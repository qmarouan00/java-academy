/* ==========================================================================
   Java Academy — Éditeur de code (Monaco Editor + fallback textarea synchro)
   ========================================================================== */
(function (JA) {
  'use strict';

  const JAVA_COMPLETIONS = [
    { label: 'psvm', kind: 'Snippet', insertText: 'public static void main(String[] args) {\n    ${1}\n}', detail: 'Méthode main', snippet: true },
    { label: 'sout', kind: 'Snippet', insertText: 'System.out.println(${1});', detail: 'Afficher une ligne', snippet: true },
    { label: 'souf', kind: 'Snippet', insertText: 'System.out.printf("${1:%s%n}", ${2});', detail: 'Afficher avec formatage', snippet: true },
    { label: 'class', kind: 'Snippet', insertText: 'public class ${1:Nom} {\n    ${2}\n}', detail: 'Déclaration de classe', snippet: true },
    { label: 'record', kind: 'Snippet', insertText: 'public record ${1:Nom}(${2:String valeur}) {}', detail: 'Java record (17+)', snippet: true },
    { label: 'interface', kind: 'Snippet', insertText: 'public interface ${1:Nom} {\n    ${2}\n}', detail: 'Interface Java', snippet: true },
    { label: 'fori', kind: 'Snippet', insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n    ${3}\n}', detail: 'Boucle for indexée', snippet: true },
    { label: 'foreach', kind: 'Snippet', insertText: 'for (${1:var} ${2:item} : ${3:collection}) {\n    ${4}\n}', detail: 'Boucle for-each', snippet: true },
    { label: 'try', kind: 'Snippet', insertText: 'try {\n    ${1}\n} catch (${2:Exception} e) {\n    ${3:e.printStackTrace();}\n}', detail: 'Bloc try/catch', snippet: true },
    { label: 'Scanner', kind: 'Class', insertText: 'Scanner ${1:sc} = new Scanner(System.in);', detail: 'java.util.Scanner', snippet: true },
    { label: 'ArrayList', kind: 'Class', insertText: 'List<${1:String}> ${2:list} = new ArrayList<>();', detail: 'java.util.ArrayList', snippet: true },
    { label: 'HashMap', kind: 'Class', insertText: 'Map<${1:String}, ${2:Integer}> ${3:map} = new HashMap<>();', detail: 'java.util.HashMap', snippet: true },
    { label: 'Files.readAllLines', kind: 'Function', insertText: 'Files.readAllLines(Path.of("${1:data/notes.txt}"))', detail: 'Lire les lignes d’un fichier', snippet: true },
    { label: 'Optional', kind: 'Class', insertText: 'Optional.ofNullable(${1})', detail: 'java.util.Optional', snippet: true },
    { label: '@Override', kind: 'Keyword', insertText: '@Override\n', detail: 'Redéfinition de méthode' }
  ];

  function cssHex(styles, name, fallback) {
    const value = (styles.getPropertyValue(name) || '').trim().replace(/^#/, '');
    return /^[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
  }

  function isLightHex(hex) {
    const n = parseInt(hex, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
  }

  function languageForFile(filePath) {
    const lower = String(filePath || '').toLowerCase();
    if (lower.endsWith('.java')) return 'java';
    if (lower.endsWith('.json')) return 'json';
    if (lower.endsWith('.xml')) return 'xml';
    if (lower.endsWith('.md')) return 'markdown';
    if (lower.endsWith('.sql')) return 'sql';
    if (lower.endsWith('.properties') || lower.endsWith('.ini')) return 'ini';
    return 'plaintext';
  }

  function applySiteTheme(monaco) {
    const styles = getComputedStyle(document.documentElement);
    const hex = function (name, fallback) { return cssHex(styles, name, fallback); };

    const surface = hex('--surface', '11141b');
    const elevated = hex('--surface-elevated', '181c26');
    const text = hex('--text', 'eceff4');
    const secondary = hex('--text-secondary', '9ea8b8');
    const muted = hex('--text-muted', '7d8799');
    const accent = hex('--accent', '4f8ef7');
    const kw = hex('--tok-kw', accent);
    const type = hex('--tok-type', secondary);
    const str = hex('--tok-str', text);
    const num = hex('--tok-num', text);
    const comment = hex('--tok-comment', muted);
    const anno = hex('--tok-anno', text);

    monaco.editor.defineTheme('java-academy-site', {
      base: isLightHex(surface) ? 'vs' : 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: text, background: surface },
        { token: 'comment', foreground: comment },
        { token: 'keyword', foreground: kw },
        { token: 'type', foreground: type },
        { token: 'type.identifier', foreground: type },
        { token: 'string', foreground: str },
        { token: 'string.escape', foreground: num },
        { token: 'number', foreground: num },
        { token: 'number.float', foreground: num },
        { token: 'annotation', foreground: anno },
        { token: 'operator', foreground: secondary },
        { token: 'delimiter', foreground: muted },
        { token: 'identifier', foreground: text }
      ],
      colors: {
        'editor.background': '#' + surface,
        'editor.foreground': '#' + text,
        'editor.lineHighlightBackground': '#' + elevated,
        'editor.lineHighlightBorder': '#00000000',
        'editorLineNumber.foreground': '#' + muted + '80',
        'editorLineNumber.activeForeground': '#' + secondary,
        'editorCursor.foreground': '#' + accent,
        'editor.selectionBackground': '#' + accent + '33',
        'editor.inactiveSelectionBackground': '#' + text + '12',
        'editorIndentGuide.background1': '#' + text + '0c',
        'editorIndentGuide.activeBackground1': '#' + text + '1e',
        'editorSuggestWidget.background': '#' + elevated,
        'editorSuggestWidget.border': '#' + text + '1c',
        'editorSuggestWidget.selectedBackground': '#' + accent + '29',
        'editorSuggestWidget.foreground': '#' + text,
        'editorSuggestWidget.highlightForeground': '#' + accent,
        'editorWidget.background': '#' + elevated,
        'editorWidget.border': '#' + text + '1c',
        'scrollbarSlider.background': '#' + text + '14',
        'scrollbarSlider.hoverBackground': '#' + text + '24'
      }
    });

    monaco.editor.setTheme('java-academy-site');
  }

  function registerJavaCompletions(monaco) {
    monaco.languages.registerCompletionItemProvider('java', {
      triggerCharacters: ['.', '@'],
      provideCompletionItems: function (model, position) {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };
        const suggestions = JAVA_COMPLETIONS.map(function (item) {
          return {
            label: item.label,
            kind: monaco.languages.CompletionItemKind[item.kind] || monaco.languages.CompletionItemKind.Text,
            insertText: item.insertText,
            insertTextRules: item.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
            detail: item.detail,
            range: range
          };
        });
        return { suggestions: suggestions };
      }
    });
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
    const newStart = selStart === selEnd ? Math.max(startLineStart, selStart + deltaFirst) : startLineStart;
    const newEnd = selStart === selEnd ? newStart : startLineStart + newBlock.length;
    return { value: newValue, selStart: newStart, selEnd: newEnd };
  }

  JA.initCodeEditor = function (opts) {
    const container = opts.container;
    const fallbackWrap = opts.fallbackWrap;
    const textarea = opts.textarea;
    const gutter = opts.gutter;
    const onChange = opts.onChange || function () {};
    const onCursor = opts.onCursor || function () {};
    const onRun = opts.onRun || function () {};

    let monacoApi = null;
    let monacoEditor = null;
    let suppressChange = false;

    function updateGutter() {
      if (!textarea || !gutter) return;
      const lineCount = Math.min(textarea.value.split('\n').length, 5000);
      let nums = '';
      for (let i = 1; i <= lineCount; i++) nums += i + (i < lineCount ? '\n' : '');
      gutter.textContent = nums;
      gutter.scrollTop = textarea.scrollTop;
    }

    function updateCursorFromTextarea() {
      if (!textarea) return;
      const pos = textarea.selectionStart || 0;
      const before = textarea.value.slice(0, pos);
      const lines = before.split('\n');
      onCursor(lines.length, lines[lines.length - 1].length + 1);
    }

    // Fallback textarea listeners (aussi actifs si un script modifie #code-editor)
    if (textarea) {
      textarea.addEventListener('input', function () {
        updateGutter();
        updateCursorFromTextarea();
        if (monacoEditor && !suppressChange && monacoEditor.getValue() !== textarea.value) {
          suppressChange = true;
          monacoEditor.setValue(textarea.value);
          suppressChange = false;
        }
        onChange(textarea.value);
      });

      textarea.addEventListener('scroll', function () {
        if (gutter) gutter.scrollTop = textarea.scrollTop;
      }, { passive: true });

      textarea.addEventListener('keydown', function (event) {
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          const res = transformLines(textarea.value, textarea.selectionStart, textarea.selectionEnd, event.shiftKey ? 'unindent' : 'indent');
          textarea.value = res.value;
          textarea.selectionStart = res.selStart;
          textarea.selectionEnd = res.selEnd;
          updateGutter();
          onChange(textarea.value);
          return;
        }
        if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          if (start !== end) return;
          const before = textarea.value.slice(0, start);
          const lineStart = before.lastIndexOf('\n') + 1;
          const line = before.slice(lineStart);
          const indent = (line.match(/^[ \t]*/) || [''])[0];
          let ins = '\n' + indent;
          if (/[{(]\s*$/.test(line)) ins += '    ';
          event.preventDefault();
          textarea.setRangeText(ins, start, end, 'end');
          updateGutter();
          onChange(textarea.value);
        }
      });

      ['keyup', 'click', 'select', 'focus'].forEach(function (evt) {
        textarea.addEventListener(evt, updateCursorFromTextarea);
      });
    }

    const controller = {
      isMonaco: function () { return !!monacoEditor; },
      getValue: function () {
        if (monacoEditor) return monacoEditor.getValue();
        return textarea ? textarea.value : '';
      },
      setValue: function (val, filePath) {
        const text = val == null ? '' : String(val);
        suppressChange = true;
        if (textarea) {
          textarea.value = text;
          updateGutter();
        }
        if (monacoEditor && monacoApi) {
          const model = monacoEditor.getModel();
          if (model) {
            const lang = languageForFile(filePath);
            if (model.getLanguageId() !== lang) {
              monacoApi.editor.setModelLanguage(model, lang);
            }
            if (model.getValue() !== text) {
              model.setValue(text);
            }
          } else {
            monacoEditor.setValue(text);
          }
          monacoEditor.setScrollTop(0);
        }
        suppressChange = false;
      },
      focus: function () {
        if (monacoEditor) monacoEditor.focus();
        else if (textarea) textarea.focus();
      },
      layout: function () {
        if (monacoEditor) monacoEditor.layout();
        updateGutter();
      },
      setTheme: function () {
        if (monacoApi) applySiteTheme(monacoApi);
      },
      setTypography: function () {
        if (!monacoEditor || !monacoApi) return;
        const spec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', monospace", ligatures: false };
        const size = (JA.state && JA.state.editorFontSize) || 13;
        monacoEditor.updateOptions({
          fontFamily: spec.stack,
          fontSize: size,
          lineHeight: Math.round(size * 1.65),
          fontLigatures: !!spec.ligatures
        });
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function () {
            monacoApi.editor.remeasureFonts();
            monacoEditor.layout();
          });
        } else {
          monacoApi.editor.remeasureFonts();
        }
      },
      updateGutter: updateGutter
    };

    function showFallback() {
      if (container) container.classList.add('hidden');
      if (fallbackWrap) fallbackWrap.classList.remove('hidden');
      updateGutter();
    }

    // Commence en fallback immédiatement pour une réactivité instantanée
    showFallback();
    if (opts.initialValue != null) {
      controller.setValue(opts.initialValue, opts.initialFile);
    }

    if (typeof window.require === 'function' && container) {
      const timer = setTimeout(function () { /* garde fallback si CDN lent */ }, 4500);
      try {
        window.require.config({
          paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs' }
        });
        window.require(['vs/editor/editor.main'], function (monaco) {
          clearTimeout(timer);
          monacoApi = monaco;
          applySiteTheme(monaco);
          registerJavaCompletions(monaco);

          if (fallbackWrap) fallbackWrap.classList.add('hidden');
          container.classList.remove('hidden');

          const currentText = textarea ? textarea.value : (opts.initialValue || '');
          const activeFile = JA.state ? JA.state.activeTab : (opts.initialFile || 'Main.java');
          const fontSpec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace", ligatures: false };
          const fontSize = (JA.state && JA.state.editorFontSize) || 13;

          monacoEditor = monaco.editor.create(container, {
            value: currentText,
            language: languageForFile(activeFile),
            theme: 'java-academy-site',
            fontFamily: fontSpec.stack,
            fontSize: fontSize,
            lineHeight: Math.round(fontSize * 1.65),
            fontLigatures: !!fontSpec.ligatures,
            tabSize: 4,
            insertSpaces: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            renderLineHighlight: 'line',
            overviewRulerLanes: 0,
            hideCursorInOverviewRuler: true,
            overviewRulerBorder: false,
            padding: { top: 14, bottom: 14 },
            lineNumbers: 'on',
            lineNumbersMinChars: 4,
            lineDecorationsWidth: 12,
            glyphMargin: false,
            folding: true,
            bracketPairColorization: { enabled: true },
            autoClosingBrackets: 'always',
            autoClosingQuotes: 'always',
            suggestOnTriggerCharacters: true,
            quickSuggestions: { other: true, comments: false, strings: false },
            wordBasedSuggestions: 'currentDocument',
            automaticLayout: true,
            scrollbar: {
              verticalScrollbarSize: 6,
              horizontalScrollbarSize: 6
            }
          });

          monacoEditor.onDidChangeModelContent(function () {
            if (suppressChange) return;
            const val = monacoEditor.getValue();
            if (textarea) textarea.value = val;
            onChange(val);
          });

          monacoEditor.onDidChangeCursorPosition(function (e) {
            if (e && e.position) {
              onCursor(e.position.lineNumber, e.position.column);
            }
          });

          monacoEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, function () {
            onRun();
          });

          if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function () {
              monaco.editor.remeasureFonts();
              monacoEditor.layout();
            });
          }
        }, function () {
          clearTimeout(timer);
          showFallback();
        });
      } catch (_e) {
        clearTimeout(timer);
        showFallback();
      }
    }

    return controller;
  };
})(window.JA = window.JA || {});
