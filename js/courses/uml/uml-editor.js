/* ==========================================================================
   COO en UML — Éditeur DSL UML (Monaco + coloration + snippets + fallback)
   Miroir fidèle de js/courses/bdd/sql-editor.js.
   ========================================================================== */
(function (JA) {
  'use strict';

  const $ = JA.$;
  let editorInstance = null;
  let monacoReady = false;
  let monacoRef = null;
  let changeListeners = [];
  let cursorListeners = [];
  let runHandler = null;
  let suppressChange = false;

  const MONACO_BASE = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs';
  const UML_THEME = 'academy-uml';

  function registerUmlLanguage(monaco) {
    if (monaco.languages.getLanguages().some(function (l) { return l.id === 'uml-dsl'; })) return;
    monaco.languages.register({ id: 'uml-dsl' });
    monaco.languages.setMonarchTokensProvider('uml-dsl', {
      keywords: [
        'type', 'dir', 'direction', 'title', 'caption', 'system',
        'actor', 'uc', 'usecase', 'pkg', 'package',
        'class', 'object', 'interface', 'abstract', 'note',
        'participant', 'alt', 'opt', 'loop', 'par', 'break', 'critical', 'else', 'end', 'ref', 'destroy',
        'state', 'decision', 'junction', 'history', 'composite', 'group',
        'lane', 'partition', 'swimlane', 'endlane', 'start', 'flowend', 'action', 'merge', 'fork', 'join', 'buffer', 'datastore', 'exception',
        'entry', 'exit', 'do', 'on', 'initial', 'final', 'stereotype', 'field', 'method'
      ],
      tokenizer: {
        root: [
          [/#.*$/, 'comment'],
          [/"([^"\\]|\\.)*"/, 'string'],
          [/<<[^>]+>>|«[^»]+»/, 'annotation'],
          [/\[[^\]\n]+\]/, 'annotation'],
          [/<\|--|--\|>|\.\.\|>|<--\.\.|\*--|o--|\.\.>|~>|-->|->>|->|--|\.\./, 'type'],
          [/\b(?:usecase|package|class|object|sequence|state|activity|flow|nested|tree)\b/, 'type'],
          [/[a-zA-Z_][\w-]*/, {
            cases: {
              '@keywords': 'keyword',
              '@default': 'identifier'
            }
          }],
          [/\d+(?:\.\.\d+|\.\.\*)?/, 'number']
        ]
      }
    });

    monaco.languages.registerCompletionItemProvider('uml-dsl', {
      provideCompletionItems: function (model, position) {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };
        const snippets = [
          { label: 'usecase-block', detail: 'Relation «include» / «extend»', insertText: '${1:base} ..> ${2:inclus} : «include»' },
          { label: 'extend-rel', detail: 'Extension conditionnelle «extend»', insertText: '${1:extension} ..> ${2:base} : «extend»' },
          { label: 'class-def', detail: 'Classe UML avec attributs & méthodes', insertText: 'class ${1:NomClasse}\n  - ${2:attribut} : ${3:String}\n  + ${4:operation}() : void' },
          { label: 'composition', detail: 'Composition forte (*--)', insertText: '${1:Tout} "1" *-- "1..*" ${2:Partie}' },
          { label: 'aggregation', detail: 'Agrégation (o--)', insertText: '${1:Ensemble} "0..*" o-- "1..*" ${2:Element}' },
          { label: 'heritage', detail: 'Héritage (<|--)', insertText: '${1:ClasseMere} <|-- ${2:ClasseFille}' },
          { label: 'alt-fragment', detail: 'Fragment combiné alt / else', insertText: 'alt [${1:condition}]\n  ${2:A} -> ${3:B} : ${4:msg}()\nelse [else]\n  ${2:A} -> ${3:B} : ${5:autre}()\nend' },
          { label: 'loop-fragment', detail: 'Fragment combiné loop', insertText: 'loop [${1:pour chaque élément}]\n  ${2:A} -> ${3:B} : ${4:verifier}()\nend' },
          { label: 'opt-fragment', detail: 'Fragment combiné opt', insertText: 'opt [${1:condition}]\n  ${2:A} -> ${3:B} : ${4:action}()\nend' },
          { label: 'state-def', detail: 'État UML avec entry/do/exit', insertText: 'state ${1:Actif} "${2:Actif}"\n  entry / ${3:init}()\n  do / ${4:traiter}()\n  exit / ${5:nettoyer}()' },
          { label: 'lane-def', detail: 'Partition (swimlane) d’activité', insertText: 'lane ${1:acteur} "${2:Acteur}"\n  action ${3:a1} "${4:Action}"' }
        ];
        return {
          suggestions: snippets.map(function (s) {
            return {
              label: s.label,
              kind: monaco.languages.CompletionItemKind.Snippet,
              detail: s.detail,
              insertText: s.insertText,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range: range
            };
          })
        };
      }
    });
  }

  function applyTheme() {
    if (!monacoRef || !JA.applyMonacoTheme) return;
    JA.applyMonacoTheme(monacoRef, UML_THEME);
    monacoRef.editor.setTheme(UML_THEME);
  }

  function applyTypography() {
    if (!editorInstance) return;
    const spec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', monospace", ligatures: false };
    editorInstance.updateOptions({
      fontFamily: spec.stack,
      fontSize: JA.state.editorFontSize || 13,
      fontLigatures: Boolean(spec.ligatures)
    });
  }

  function syncFallbackGutter() {
    const ta = $('#code-editor');
    const gutter = $('#editor-gutter');
    if (!ta || !gutter) return;
    const lines = Math.max(1, String(ta.value || '').split('\n').length);
    const nums = [];
    for (let i = 1; i <= lines; i++) nums.push(i);
    gutter.textContent = nums.join('\n');
  }

  function initFallback(initialValue) {
    const wrap = $('#fallback-editor-wrap');
    const ta = $('#code-editor');
    if (!wrap || !ta) return;
    wrap.classList.remove('hidden');
    ta.value = initialValue || '';
    syncFallbackGutter();

    ta.addEventListener('input', function () {
      syncFallbackGutter();
      if (!suppressChange) changeListeners.forEach(function (fn) { fn(ta.value); });
    });
    ta.addEventListener('scroll', function () {
      const gutter = $('#editor-gutter');
      if (gutter) gutter.scrollTop = ta.scrollTop;
    });
    ta.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
        ev.preventDefault();
        if (runHandler) runHandler();
      } else if (ev.key === 'Tab') {
        ev.preventDefault();
        const s = ta.selectionStart;
        const e = ta.selectionEnd;
        ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(e);
        ta.selectionStart = ta.selectionEnd = s + 2;
        syncFallbackGutter();
        if (!suppressChange) changeListeners.forEach(function (fn) { fn(ta.value); });
      }
    });
  }

  function upgradeToMonaco(initialValue) {
    const container = $('#monaco-container');
    if (!container || typeof window.require !== 'function') return;
    try {
      window.require.config({ paths: { vs: MONACO_BASE } });
      window.require(['vs/editor/editor.main'], function (monaco) {
        monacoRef = monaco;
        registerUmlLanguage(monaco);
        applyTheme();
        const spec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', monospace", ligatures: false };
        const ta = $('#code-editor');
        const currentVal = ta ? ta.value : (initialValue || '');

        editorInstance = monaco.editor.create(container, {
          value: currentVal,
          language: 'uml-dsl',
          theme: UML_THEME,
          automaticLayout: true,
          minimap: { enabled: false },
          fontFamily: spec.stack,
          fontSize: JA.state.editorFontSize || 13,
          fontLigatures: Boolean(spec.ligatures),
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          wordWrap: 'off',
          tabSize: 2,
          insertSpaces: true,
          padding: { top: 10, bottom: 10 },
          renderLineHighlight: 'line',
          overviewRulerLanes: 0
        });

        const wrap = $('#fallback-editor-wrap');
        if (wrap) wrap.classList.add('hidden');
        monacoReady = true;

        editorInstance.onDidChangeModelContent(function () {
          if (suppressChange) return;
          const val = editorInstance.getValue();
          changeListeners.forEach(function (fn) { fn(val); });
        });

        editorInstance.onDidChangeCursorPosition(function (ev) {
          cursorListeners.forEach(function (fn) { fn(ev.position.lineNumber, ev.position.column); });
        });

        editorInstance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, function () {
          if (runHandler) runHandler();
        });
      });
    } catch (_e) { /* garde fallback textarea */ }
  }

  JA.UmlEditor = {
    init: function (initialValue) {
      initFallback(initialValue);
      upgradeToMonaco(initialValue);
      JA.runtime.editor = {
        setTheme: applyTheme,
        setTypography: applyTypography,
        layout: function () { if (editorInstance) editorInstance.layout(); }
      };
    },
    getValue: function () {
      if (monacoReady && editorInstance) return editorInstance.getValue();
      const ta = $('#code-editor');
      return ta ? ta.value : '';
    },
    setValue: function (val) {
      const next = String(val == null ? '' : val);
      suppressChange = true;
      try {
        if (monacoReady && editorInstance) {
          if (editorInstance.getValue() !== next) editorInstance.setValue(next);
        }
        const ta = $('#code-editor');
        if (ta) {
          ta.value = next;
          syncFallbackGutter();
        }
      } finally {
        suppressChange = false;
      }
    },
    insertText: function (snippet) {
      if (monacoReady && editorInstance) {
        const sel = editorInstance.getSelection();
        editorInstance.executeEdits('uml-snippet', [{ range: sel, text: snippet, forceMoveMarkers: true }]);
        editorInstance.focus();
      } else {
        const ta = $('#code-editor');
        if (!ta) return;
        const s = ta.selectionStart;
        ta.value = ta.value.slice(0, s) + snippet + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + snippet.length;
        syncFallbackGutter();
        changeListeners.forEach(function (fn) { fn(ta.value); });
        ta.focus();
      }
    },
    onChange: function (fn) { changeListeners.push(fn); },
    onCursor: function (fn) { cursorListeners.push(fn); },
    onRun: function (fn) { runHandler = fn; },
    setTheme: applyTheme,
    setTypography: applyTypography
  };
})(window.JA);
