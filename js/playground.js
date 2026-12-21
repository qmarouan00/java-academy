/* ==========================================================================
   Java Academy — Playground : onglets de fichiers, éditeur, console de sortie
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;

  /* ------------------------------ Onglets ---------------------------------- */
  JA.renderTabs = function () {
    const el = JA.$('#file-tabs');
    if (!el) return;
    const st = JA.state;
    const files = ['Main.java'].concat(st.filesOrder.filter(function (n) { return n !== 'Main.java'; }));
    let html = '';

    files.forEach(function (name) {
      const base = st.baseline && st.baseline.files ? st.baseline.files[name] : undefined;
      const modified = base === undefined ? true : (st.codeByFile[name] || '') !== base;
      const isExtra = name !== 'Main.java';
      html += '<button type="button" class="file-tab' + (st.activeTab === name ? ' is-active' : '') + '" data-tab="' + esc(name) + '" role="tab" aria-selected="' + (st.activeTab === name) + '">';
      html += '<span class="tab-dot"></span><span>' + esc(name) + '</span>';
      if (modified) html += '<span class="tab-status" title="Fichier modifié depuis l’exemple">●</span>';
      if (isExtra) html += '<span class="tab-close" data-close-file="' + esc(name) + '" title="Fermer ' + esc(name) + '" role="button" aria-label="Fermer ' + esc(name) + '">×</span>';
      html += '</button>';
    });

    html += '<button type="button" class="file-tab is-console' + (st.activeTab === 'console' ? ' is-active' : '') + '" data-tab="console" role="tab" aria-selected="' + (st.activeTab === 'console') + '">';
    html += '<span class="tab-dot"></span><span>Console Output</span></button>';
    el.innerHTML = html;
  };

  JA.syncEditorToState = function () {
    const st = JA.state;
    if (st.activeTab === 'console') return;
    const ta = JA.$('#code-editor');
    if (!ta) return;
    st.codeByFile[st.activeTab] = ta.value;
    JA.runtime.editorPos[st.activeTab] = {
      scrollTop: ta.scrollTop,
      selStart: ta.selectionStart,
      selEnd: ta.selectionEnd
    };
  };

  JA.updateGutter = function () {
    const ta = JA.$('#code-editor');
    const gutter = JA.$('#editor-gutter');
    if (!ta || !gutter) return;
    const lineCount = Math.min(ta.value.split('\n').length, 5000);
    let nums = '';
    for (let i = 1; i <= lineCount; i++) nums += i + (i < lineCount ? '\n' : '');
    gutter.textContent = nums;
    gutter.scrollTop = ta.scrollTop;
  };

  JA.updateEditorMeta = function () {
    const st = JA.state;
    const file = st.activeTab === 'console' ? null : st.activeTab;
    const label = JA.$('#editor-file-label');
    if (label) label.textContent = file || 'Main.java';

    const dirty = JA.$('#editor-dirty');
    if (dirty) {
      let isDirty = false;
      if (file && st.baseline && st.baseline.files) {
        const base = st.baseline.files[file];
        isDirty = base === undefined ? true : (st.codeByFile[file] !== base);
      }
      dirty.hidden = !isDirty;
    }

    const chip = JA.$('#editor-example-label');
    if (chip) {
      const title = st.baseline && st.baseline.title;
      chip.hidden = !title;
      if (title) {
        chip.textContent = title;
        chip.title = title;
      }
    }
  };

  JA.updateCursor = function () {
    const ta = JA.$('#code-editor');
    const cur = JA.$('#pg-cursor');
    if (!ta || !cur) return;
    const pos = ta.selectionStart || 0;
    const before = ta.value.slice(0, pos);
    const lines = before.split('\n');
    cur.textContent = 'Ln ' + lines.length + ', Col ' + (lines[lines.length - 1].length + 1);
  };

  JA.applyActiveTabToView = function () {
    const st = JA.state;
    const isConsole = st.activeTab === 'console';
    const editorView = JA.$('#editor-view');
    const consoleView = JA.$('#console-view');
    if (editorView) editorView.hidden = isConsole;
    if (consoleView) consoleView.hidden = !isConsole;

    if (isConsole) {
      const si = JA.$('#stdin-input');
      if (si) si.value = st.stdin || '';
      return;
    }

    if (st.filesOrder.indexOf(st.activeTab) === -1) st.activeTab = 'Main.java';
    const ta = JA.$('#code-editor');
    if (!ta) return;
    ta.value = st.codeByFile[st.activeTab] != null ? st.codeByFile[st.activeTab] : '';
    const pos = JA.runtime.editorPos[st.activeTab];
    if (pos) {
      requestAnimationFrame(function () {
        try {
          ta.selectionStart = pos.selStart;
          ta.selectionEnd = pos.selEnd;
        } catch (_e) { /* ignoré */ }
        ta.scrollTop = pos.scrollTop || 0;
        JA.updateGutter();
      });
    }
    JA.updateGutter();
    JA.updateEditorMeta();
    JA.updateCursor();
  };

  JA.setActiveTab = function (tab, opts) {
    opts = opts || {};
    const st = JA.state;
    if (!opts.skipSave) JA.syncEditorToState();
    if (tab !== 'console' && st.filesOrder.indexOf(tab) === -1) tab = 'Main.java';
    st.activeTab = tab;
    JA.renderTabs();
    JA.applyActiveTabToView();
    if (!opts.skipSave) JA.saveSoon();
  };

  JA.closeFile = function (name) {
    const st = JA.state;
    if (name === 'Main.java' || st.filesOrder.indexOf(name) === -1) return;
    JA.syncEditorToState();
    const wasActive = st.activeTab === name;
    st.filesOrder = st.filesOrder.filter(function (n) { return n !== name; });
    delete st.codeByFile[name];
    delete JA.runtime.editorPos[name];
    if (wasActive) st.activeTab = 'Main.java';
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.saveState();
    JA.toast('Fichier ' + name + ' fermé (Réinitialiser le restaure).');
  };

  /* ------------------------- Chargement / réinitialisation ---------------- */
  JA.loadExample = function (exampleId, opts) {
    opts = opts || {};
    const entry = JA.exampleMap.get(exampleId);
    if (!entry) {
      JA.toast('Exemple introuvable.');
      return;
    }
    const ex = entry.example;
    JA.syncEditorToState();

    const files = { 'Main.java': ex.code || '' };
    const order = ['Main.java'];
    (Array.isArray(ex.extraFiles) ? ex.extraFiles : []).forEach(function (f) {
      if (f && f.name && f.name !== 'Main.java' && order.indexOf(f.name) === -1) {
        files[f.name] = f.code || '';
        order.push(f.name);
      }
    });

    JA.state.filesOrder = order;
    JA.state.codeByFile = files;
    JA.state.stdin = ex.stdin != null ? String(ex.stdin) : '';
    JA.state.baseline = {
      exampleId: ex.id,
      title: ex.title || 'Exemple',
      files: Object.assign({}, files),
      order: order.slice(),
      stdin: JA.state.stdin,
      expected: ex.expected != null ? String(ex.expected) : ''
    };
    JA.state.activeTab = 'Main.java';
    JA.runtime.editorPos = {};

    const stdinEl = JA.$('#stdin-input');
    if (stdinEl) stdinEl.value = JA.state.stdin;

    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.renderOutputPlaceholder();
    JA.saveState();

    if (JA.switchMobileView) JA.switchMobileView('playground');
    if (opts.run) {
      JA.runCode();
    } else {
      JA.toast('Exemple chargé : « ' + (ex.title || 'Exemple') + ' »');
    }
  };

  JA.resetCode = function () {
    const st = JA.state;
    const b = st.baseline;
    if (!b || !b.order || !b.order.length) {
      JA.toast('Aucun code initial à restaurer.');
      return;
    }
    st.filesOrder = b.order.slice();
    st.codeByFile = Object.assign({}, b.files);
    st.stdin = b.stdin || '';
    st.activeTab = 'Main.java';
    JA.runtime.editorPos = {};

    const stdinEl = JA.$('#stdin-input');
    if (stdinEl) stdinEl.value = st.stdin;

    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.renderOutputPlaceholder();
    JA.saveState();
    JA.toast('Code réinitialisé.');
  };

  /* ----------------------------- Console : rendu --------------------------- */
  JA.providerDisplayText = function (result) {
    if (!result) return 'Moteur Java';
    if (result.provider === 'local') return result.runner || 'Serveur local (JDK)';
    if (result.provider === 'judge0') return 'Judge0 CE · JDK 17';
    if (result.provider === 'piston') return result.runner || 'Piston';
    return result.provider || 'Moteur Java';
  };

  JA.formatTime = function (ms) {
    if (ms == null || isNaN(ms)) return '';
    const s = Math.max(0, Number(ms)) / 1000;
    return (s < 0.01 ? '< 0,01 s' : s.toFixed(2).replace('.', ',') + ' s');
  };

  JA.outputPlaceholderHtml = function () {
    return '<div class="output-empty">' +
      '<div class="output-empty-icon" aria-hidden="true">▶</div>' +
      '<div><strong>Prêt à exécuter</strong>' +
      '<p>Cliquez sur <em>Exécuter</em> (ou <kbd>Ctrl</kbd> + <kbd>Entrée</kbd>) pour compiler et lancer <code>Main.java</code>.<br>' +
      'Pour les programmes avec <code>Scanner</code>, renseignez l’entrée standard ci-dessus.</p></div></div>';
  };

  JA.renderOutputPlaceholder = function () {
    const el = JA.$('#output-area');
    if (el) el.innerHTML = JA.outputPlaceholderHtml();
    JA.runtime.lastOutputText = '';
  };

  JA.renderRunning = function (chain) {
    const el = JA.$('#output-area');
    if (!el) return;
    let label = 'moteur Java';
    if (chain && chain.length) {
      if (chain[0] === 'local') label = 'Serveur local (JDK)';
      else if (chain[0] === 'judge0') label = 'Judge0 CE (cloud)';
      else if (chain[0] === 'piston') label = 'Piston';
    }
    el.innerHTML = '<div class="run-status"><span class="run-badge running">Compilation &amp; exécution…</span><span>' + esc(label) + '</span></div>' +
      '<div class="output-hint">Envoi du code, compilation avec <code>javac</code> puis exécution de <code>Main</code>. La réponse prend généralement 1 à 3 secondes.</div>';
  };

  function buildHints(result, compileFailed) {
    const all = String(result.compileOutput || '') + '\n' + String(result.stderr || '');
    const hints = [];
    if (result.timedOut) hints.push('Délai dépassé : vérifiez la condition d’arrêt de vos boucles et les lectures <code>Scanner</code> qui attendent une entrée absente.');
    if (/NoSuchElementException|No line found/i.test(all)) hints.push('Le programme attend une entrée avec <code>Scanner</code> : renseignez le champ « Entrée standard » (une valeur par ligne), puis relancez.');
    if (/InputMismatchException/i.test(all)) hints.push('Le type lu par <code>Scanner</code> ne correspond pas à la saisie (par exemple <code>nextInt()</code> avec du texte).');
    if (/NumberFormatException/i.test(all)) hints.push('La valeur fournie ne correspond pas au type numérique attendu.');
    if (/ArrayIndexOutOfBoundsException/i.test(all)) hints.push('Indice hors limites : un tableau de taille <code>n</code> se parcourt de <code>0</code> à <code>n - 1</code>.');
    if (/NullPointerException/i.test(all)) hints.push('NullPointerException : un objet ou tableau est encore <code>null</code> au moment de l’appel.');
    if (/class \w+ is public, should be declared in a file named/i.test(all)) hints.push('Une seule classe <code>public</code> par programme : gardez <code>public</code> sur <code>Main</code> et retirez-le des autres classes (comme dans <code>DatabaseUtils.java</code>).');
    if (/cannot find symbol/i.test(all) && !/class \w+ is public/i.test(all)) hints.push('Symbole introuvable : vérifiez l’orthographe, la casse, les imports et la portée de la variable ou méthode.');
    if (/incompatible types|lossy conversion/i.test(all)) hints.push('Types incompatibles : vérifiez le type de la variable (un <code>double</code> ne rentre pas dans un <code>int</code> sans cast explicite).');
    if (/non-static (variable|method)|cannot be referenced from a static context/i.test(all)) hints.push('Contexte statique : depuis <code>main</code> (static), appelez une méthode d’instance via un objet, ou déclarez la méthode <code>static</code>.');
    if (/missing return statement/i.test(all)) hints.push('Une méthode non <code>void</code> doit renvoyer une valeur sur tous les chemins d’exécution.');
    if (/reached end of file while parsing|illegal start of|expected .* but found|unclosed/i.test(all)) hints.push('Erreur de syntaxe : vérifiez les accolades <code>{ }</code>, les parenthèses et les points-virgules.');
    if (compileFailed && /package .* does not exist/i.test(all)) hints.push('Le package importé n’est pas disponible dans l’environnement d’exécution standard (JDK).');
    return hints.slice(0, 3);
  }

  JA.renderResult = function (result, info) {
    info = info || {};
    const el = JA.$('#output-area');
    if (!el) return;

    const compileFailed = !!(result.compileOutput && result.exitCode !== 0 && !result.timedOut && !result.stdout && !result.stderr);
    let badgeClass = 'ok';
    let badgeText = 'Exécution réussie';

    if (result.timedOut) {
      badgeClass = 'err';
      badgeText = 'Délai dépassé';
    } else if (compileFailed) {
      badgeClass = 'err';
      badgeText = 'Erreur de compilation';
    } else if (result.exitCode === 0) {
      badgeClass = 'ok';
      badgeText = 'Exécution réussie';
    } else if (result.exitCode == null) {
      badgeClass = 'warn';
      badgeText = 'Exécution interrompue' + (result.signal ? ' (' + result.signal + ')' : '');
    } else {
      badgeClass = 'err';
      badgeText = 'Erreur d’exécution (code ' + result.exitCode + ')';
    }

    const timeText = JA.formatTime(result.timeMs);
    let html = '<div class="run-status">';
    html += '<span class="run-badge ' + badgeClass + '">' + esc(badgeText) + '</span>';
    html += '<span>' + esc(JA.providerDisplayText(result)) + '</span>';
    if (timeText) html += '<span>· ' + esc(timeText) + '</span>';
    if (info.expectedMatch === true) html += '<span class="run-badge ok">✓ Sortie conforme à l’attendu</span>';
    else if (info.expectedMatch === false && badgeClass === 'ok') html += '<span class="run-badge warn">⚠ Différente de l’attendu</span>';
    html += '</div>';

    const parts = [];

    if (result.compileOutput) {
      if (compileFailed) {
        html += '<div class="output-section"><div class="output-section-label err">Erreur de compilation</div><pre class="output-pre compile">' + esc(result.compileOutput) + '</pre></div>';
        parts.push(result.compileOutput);
      } else {
        html += '<div class="output-section"><div class="output-section-label warn">Avertissements de compilation</div><pre class="output-pre compile">' + esc(result.compileOutput) + '</pre></div>';
        parts.push(result.compileOutput);
      }
    }

    if (result.stdout) {
      html += '<div class="output-section"><div class="output-section-label ok">Sortie standard (stdout)</div><pre class="output-pre">' + esc(result.stdout) + '</pre>';
      if (!/\n$/.test(result.stdout)) html += '<div class="output-no-newline">(sortie sans saut de ligne final)</div>';
      html += '</div>';
      parts.push(result.stdout);
    }

    if (result.stderr) {
      html += '<div class="output-section"><div class="output-section-label err">Erreur standard (stderr)</div><pre class="output-pre stderr">' + esc(result.stderr) + '</pre></div>';
      parts.push(result.stderr);
    }

    if (!result.stdout && !result.stderr && !result.compileOutput) {
      if (result.timedOut) {
        html += '<div class="output-hint">Le programme a dépassé le temps d’exécution autorisé et a été arrêté.</div>';
      } else if (result.exitCode === 0) {
        html += '<div class="output-hint">Le programme s’est terminé correctement mais n’a rien affiché. Utilisez <code>System.out.println(...)</code> pour afficher un résultat.</div>';
      } else if (!compileFailed) {
        html += '<div class="output-hint">Le programme s’est terminé avec le code ' + esc(String(result.exitCode)) + ' sans message d’erreur.</div>';
      }
    }

    const hints = buildHints(result, compileFailed);
    hints.forEach(function (h) {
      html += '<div class="output-hint">💡 ' + h + '</div>';
    });

    el.innerHTML = html;
    JA.runtime.lastOutputText = parts.join('\n').replace(/^\n+|\n+$/g, '');
  };

  JA.renderReferenceOutput = function (error) {
    const expected = (JA.state.baseline && JA.state.baseline.expected) || '';
    JA.runtime.lastOutputText = expected;
    const attempts = (error && error.attempts) || [];
    const reasons = attempts.map(function (a) {
      const label = JA.providerLabel ? JA.providerLabel(a.provider) : a.provider;
      return label + ' — ' + a.message;
    }).join(' · ');
    const el = JA.$('#output-area');
    if (!el) return;
    el.innerHTML = '<div class="run-status"><span class="run-badge warn">Sortie de référence</span><span>Moteur d’exécution indisponible · code non exécuté</span></div>' +
      '<div class="output-section"><div class="output-section-label ok">Sortie attendue (exemple non modifié)</div><pre class="output-pre ref">' + esc(expected) + '</pre></div>' +
      '<div class="output-hint">' + (reasons ? '<strong>Détail :</strong> ' + esc(reasons) + '<br><br>' : '') +
      '<strong>Astuce :</strong> ce code n’a pas été exécuté. Lancez <code>node server.js</code> à la racine du projet (nécessite un JDK 17+) puis ouvrez <code>http://localhost:3000</code> pour une exécution 100 % locale, ou vérifiez votre connexion Internet pour utiliser Judge0 CE.</div>';
  };

  JA.renderFailure = function (error) {
    JA.runtime.lastOutputText = '';
    const attempts = (error && error.attempts) || [];
    const details = attempts.length
      ? attempts.map(function (a) {
          const label = JA.providerLabel ? JA.providerLabel(a.provider) : a.provider;
          return '- ' + label + ' : ' + a.message;
        }).join('<br>')
      : esc(error && error.message ? error.message : 'Erreur inconnue');
    const el = JA.$('#output-area');
    if (!el) return;
    el.innerHTML = '<div class="run-status"><span class="run-badge err">Exécution impossible</span><span>Aucun moteur d’exécution disponible</span></div>' +
      '<div class="output-section"><div class="output-section-label err">Détails</div><pre class="output-pre stderr">' + details + '</pre></div>' +
      '<div class="output-hint">Le code ayant été modifié, aucune sortie de référence ne peut être affichée.<br><br>' +
      '<strong>Solutions :</strong><br>' +
      '• Lancez le serveur local : <code>node server.js</code> puis ouvrez <code>http://localhost:3000</code> (nécessite un JDK 17+).<br>' +
      '• Vérifiez votre connexion Internet : le mode automatique utilise Judge0 CE (cloud).<br>' +
      '• Configurez une instance Piston compatible dans ⚙︎ Paramètres.</div>';
  };

  /* ------------------------- Éditeur : transformations --------------------- */
  function handleEditorChanged() {
    JA.syncEditorToState();
    JA.updateGutter();
    JA.updateEditorMeta();
    JA.updateCursor();
    JA.renderTabs();
    JA.saveSoon();
  }

  function transformLines(value, selStart, selEnd, mode) {
    const startLineStart = value.lastIndexOf('\n', selStart - 1) + 1;
    let endIdx = selEnd;
    if (endIdx > selStart && value.charAt(endIdx - 1) === '\n') endIdx--;
    let endLineEnd = value.indexOf('\n', endIdx);
    if (endLineEnd === -1) endLineEnd = value.length;

    const block = value.slice(startLineStart, endLineEnd);
    const lines = block.split('\n');
    let deltaFirst = 0;
    const newLines = lines.map(function (line, i) {
      if (mode === 'indent') {
        if (i === 0) deltaFirst += 4;
        return '    ' + line;
      }
      const m = (line.match(/^ {1,4}/) || [''])[0].length;
      if (i === 0) deltaFirst -= m;
      return line.slice(m);
    });
    const newBlock = newLines.join('\n');
    const newValue = value.slice(0, startLineStart) + newBlock + value.slice(endLineEnd);

    let newStart;
    let newEnd;
    if (selStart === selEnd) {
      newStart = newEnd = Math.max(startLineStart, selStart + deltaFirst);
    } else {
      newStart = startLineStart;
      newEnd = startLineStart + newBlock.length;
    }
    return { value: newValue, selStart: newStart, selEnd: newEnd };
  }

  /* -------------------------- Initialisation du playground ---------------- */
  JA.initPlayground = function () {
    const tabs = JA.$('#file-tabs');
    const ta = JA.$('#code-editor');
    const gutter = JA.$('#editor-gutter');
    const stdinEl = JA.$('#stdin-input');

    if (tabs) {
      tabs.addEventListener('click', function (event) {
        const closeBtn = event.target.closest('[data-close-file]');
        if (closeBtn) {
          event.stopPropagation();
          JA.closeFile(closeBtn.dataset.closeFile);
          return;
        }
        const tab = event.target.closest('[data-tab]');
        if (tab) JA.setActiveTab(tab.dataset.tab);
      });
    }

    if (ta) {
      ta.addEventListener('input', handleEditorChanged);

      ta.addEventListener('scroll', function () {
        if (gutter) gutter.scrollTop = ta.scrollTop;
      }, { passive: true });

      ta.addEventListener('keydown', function (event) {
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          const res = transformLines(ta.value, ta.selectionStart, ta.selectionEnd, event.shiftKey ? 'unindent' : 'indent');
          ta.value = res.value;
          ta.selectionStart = res.selStart;
          ta.selectionEnd = res.selEnd;
          handleEditorChanged();
          return;
        }
        if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          const start = ta.selectionStart;
          const end = ta.selectionEnd;
          if (start !== end) return;
          const before = ta.value.slice(0, start);
          const lineStart = before.lastIndexOf('\n') + 1;
          const line = before.slice(lineStart);
          const indent = (line.match(/^[ \t]*/) || [''])[0];
          let ins = '\n' + indent;
          if (/[{(]\s*$/.test(line)) ins += '    ';
          event.preventDefault();
          ta.setRangeText(ins, start, end, 'end');
          handleEditorChanged();
        }
        // Ctrl+Entrée est géré globalement dans app.js
      });

      ['keyup', 'click', 'select', 'focus'].forEach(function (evt) {
        ta.addEventListener(evt, JA.updateCursor);
      });
    }

    if (stdinEl) {
      stdinEl.addEventListener('input', function () {
        JA.state.stdin = stdinEl.value;
        JA.saveSoon();
      });
    }

    const btnReset = JA.$('#btn-reset');
    if (btnReset) btnReset.addEventListener('click', JA.resetCode);

    const btnRun = JA.$('#btn-run');
    if (btnRun) btnRun.addEventListener('click', function () { if (JA.runCode) JA.runCode(); });

    const btnCopy = JA.$('#btn-copy-output');
    if (btnCopy) {
      btnCopy.addEventListener('click', function () {
        const text = JA.runtime.lastOutputText || '';
        if (!text) {
          JA.toast('Aucune sortie à copier.');
          return;
        }
        JA.copyText(text).then(function (ok) {
          JA.toast(ok ? 'Sortie copiée dans le presse-papiers.' : 'Copie impossible dans ce navigateur.');
        });
      });
    }

    const btnClear = JA.$('#btn-clear-output');
    if (btnClear) {
      btnClear.addEventListener('click', function () {
        JA.renderOutputPlaceholder();
      });
    }

    const btnBack = JA.$('#btn-back-to-code');
    if (btnBack) {
      btnBack.addEventListener('click', function () {
        JA.setActiveTab('Main.java');
      });
    }

    if (stdinEl) stdinEl.value = JA.state.stdin || '';
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.renderOutputPlaceholder();
  };
})(window.JA = window.JA || {});
