/* ==========================================================================
   Java Academy — Éditeur de code (Monaco Editor + fallback textarea synchro)
   ========================================================================== */
(function (JA) {
  'use strict';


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
    const colorEnabled = document.documentElement.dataset.codeColor !== 'off';
    const kw = colorEnabled ? hex('--tok-kw', accent) : text;
    const type = colorEnabled ? hex('--tok-type', secondary) : text;
    const str = colorEnabled ? hex('--tok-str', text) : text;
    const num = colorEnabled ? hex('--tok-num', text) : text;
    const comment = hex('--tok-comment', muted);
    const anno = colorEnabled ? hex('--tok-anno', text) : text;

    monaco.editor.defineTheme('java-academy-site', {
      base: isLightHex(surface) ? 'vs' : 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: text, background: surface },
        { token: 'comment', foreground: comment, fontStyle: 'italic' },
        { token: 'keyword', foreground: kw, fontStyle: colorEnabled ? 'bold' : '' },
        { token: 'type', foreground: type },
        { token: 'type.identifier', foreground: type },
        { token: 'string', foreground: str },
        { token: 'string.escape', foreground: num },
        { token: 'number', foreground: num },
        { token: 'number.float', foreground: num },
        { token: 'annotation', foreground: anno },
        { token: 'metatag', foreground: anno },
        { token: 'operator', foreground: colorEnabled ? kw : secondary },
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


  let monacoLspRegistered = false;

  function lspMarkdown(contents) {
    if (contents == null) return '';
    if (typeof contents === 'string') return contents;
    if (Array.isArray(contents)) {
      return contents.map(function (part) {
        if (typeof part === 'string') return part;
        if (part && typeof part.value === 'string') {
          if (part.language) return '```' + part.language + '\n' + part.value + '\n```';
          return part.value;
        }
        return '';
      }).filter(Boolean).join('\n\n');
    }
    if (typeof contents === 'object' && typeof contents.value === 'string') return contents.value;
    return String(contents);
  }

  function lspHoverContents(contents) {
    if (contents == null) return [];
    if (typeof contents === 'string') return [{ value: contents }];
    if (Array.isArray(contents)) {
      return contents.map(function (part) {
        if (typeof part === 'string') return { value: part };
        if (part && typeof part.value === 'string') {
          if (part.language) return { value: '```' + part.language + '\n' + part.value + '\n```' };
          return { value: part.value };
        }
        return null;
      }).filter(Boolean);
    }
    if (typeof contents === 'object' && typeof contents.value === 'string') {
      return [{ value: contents.value }];
    }
    return [];
  }

  function lspDocumentation(doc) {
    if (doc == null) return undefined;
    if (typeof doc === 'string') return { value: doc };
    if (typeof doc === 'object' && typeof doc.value === 'string') {
      return doc.kind === 'plaintext' ? doc.value : { value: doc.value };
    }
    return undefined;
  }

  function toMonacoRange(monaco, range) {
    return new monaco.Range(
      range.start.line + 1,
      range.start.character + 1,
      range.end.line + 1,
      range.end.character + 1
    );
  }

  function registerLspProviders(monaco, getCurrentFile) {
    if (monacoLspRegistered) return;
    monacoLspRegistered = true;
    const K = monaco.languages.CompletionItemKind;
    const kindMap = {
      1: 'Text', 2: 'Method', 3: 'Function', 4: 'Constructor', 5: 'Field',
      6: 'Variable', 7: 'Class', 8: 'Interface', 9: 'Module', 10: 'Property',
      11: 'Unit', 12: 'Value', 13: 'Enum', 14: 'Keyword', 15: 'Snippet',
      16: 'Color', 17: 'File', 18: 'Reference', 19: 'Folder', 20: 'EnumMember',
      21: 'Constant', 22: 'Struct', 23: 'Event', 24: 'Operator', 25: 'TypeParameter'
    };

    monaco.languages.registerCompletionItemProvider('java', {
      triggerCharacters: ['.', '@', '(', ' ', '<', ':'],
      provideCompletionItems: async function (model, position) {
        if (!JA.LSP || !JA.LSP.isReady()) return { suggestions: [] };
        let result;
        try {
          result = await JA.LSP.complete(getCurrentFile(), position.lineNumber - 1, position.column - 1);
        } catch (_e) {
          return { suggestions: [] };
        }
        if (!result) return { suggestions: [] };
        const items = Array.isArray(result) ? result : (result.items || []);
        const word = model.getWordUntilPosition(position);
        const defaultRange = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
        const suggestions = [];
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (!item || typeof item.label !== 'string') continue;
          let insertText = item.insertText != null ? item.insertText : item.label;
          let range = defaultRange;
          if (item.textEdit && typeof item.textEdit.newText === 'string') {
            insertText = item.textEdit.newText;
            const r = item.textEdit.range || item.textEdit.insert || item.textEdit.replace;
            if (r && r.start && r.end) range = toMonacoRange(monaco, r);
          }
          const snippet = item.insertTextFormat === 2;
          const suggestion = {
            label: item.label,
            kind: K[kindMap[item.kind] || 'Text'] || K.Text,
            insertText: insertText,
            range: range,
            detail: item.detail,
            documentation: lspDocumentation(item.documentation),
            filterText: item.filterText || item.label,
            sortText: item.sortText || String(i),
            insertTextRules: snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
            _lsp: item
          };
          if (item.preselect) suggestion.preselect = true;
          if (Array.isArray(item.commitCharacters)) suggestion.commitCharacters = item.commitCharacters;
          suggestions.push(suggestion);
        }
        return { suggestions: suggestions, incomplete: !!(result && result.isIncomplete) };
      },
      resolveCompletionItem: async function (item) {
        if (!JA.LSP || !JA.LSP.isReady() || !item || !item._lsp || !item._lsp.data) return item;
        const resolved = await JA.LSP.resolveCompletion(item._lsp);
        if (resolved) {
          if (resolved.detail) item.detail = resolved.detail;
          const doc = lspDocumentation(resolved.documentation);
          if (doc) item.documentation = doc;
        }
        return item;
      }
    });

    monaco.languages.registerHoverProvider('java', {
      provideHover: async function (model, position) {
        if (!JA.LSP || !JA.LSP.isReady()) return null;
        let result;
        try {
          result = await JA.LSP.hover(getCurrentFile(), position.lineNumber - 1, position.column - 1);
        } catch (_e) {
          return null;
        }
        if (!result || result.contents == null) return null;
        const contents = lspHoverContents(result.contents);
        if (!contents.length) return null;
        const hover = { contents: contents };
        if (result.range && result.range.start && result.range.end) {
          hover.range = toMonacoRange(monaco, result.range);
        }
        return hover;
      }
    });
  }

  function stripSnippet(text) {
    return String(text == null ? '' : text)
      .replace(/\$\{\d+:([^{}]*)\}/g, '$1')
      .replace(/\$\{\d+\}/g, '')
      .replace(/\$\d+/g, '')
      .replace(/\\([\\$}])/g, '$1');
  }

  function offsetForPosition(text, line, character) {
    const lines = String(text).split('\n');
    const clampedLine = Math.max(0, Math.min(lines.length - 1, line || 0));
    let offset = 0;
    for (let i = 0; i < clampedLine; i++) offset += lines[i].length + 1;
    return offset + Math.max(0, Math.min(lines[clampedLine].length, character || 0));
  }

  function positionForOffset(text, offset) {
    const before = String(text).slice(0, Math.max(0, offset || 0));
    const lines = before.split('\n');
    return { line: lines.length - 1, character: lines[lines.length - 1].length };
  }

  JA.initCodeEditor = function (opts) {
    const container = opts.container;
    const fallbackWrap = opts.fallbackWrap;
    const textarea = opts.textarea;
    const gutter = opts.gutter;
    const onChange = opts.onChange || function () {};
    const onCursor = opts.onCursor || function () {};
    const onRun = opts.onRun || function () {};
    const shell = container && container.parentNode ? container.parentNode : null;

    let monacoApi = null;
    let monacoEditor = null;
    let suppressChange = false;
    let currentFile = opts.initialFile || (JA.state && JA.state.activeTab) || 'src/Main.java';
    const diagnosticsByFile = new Map();
    let fallbackSuggest = null;
    let fallbackSuggestEl = null;
    let fallbackHoverEl = null;
    let fallbackDiagEl = null;
    let suggestTimer = null;
    let suggestSeq = 0;
    let fallbackKeydownHandler = null;

    function isMonacoActive() {
      return !!(monacoEditor && monacoApi);
    }

    function hideFallbackPopups() {
      if (fallbackSuggestEl) fallbackSuggestEl.hidden = true;
      fallbackSuggest = null;
      if (fallbackHoverEl) fallbackHoverEl.hidden = true;
      clearTimeout(suggestTimer);
    }

    function severityLabel(severity) {
      return severity === 1 ? 'Erreur' : severity === 2 ? 'Avertissement' : severity === 3 ? 'Info' : 'Info';
    }

    function markerSeverity(monaco, severity) {
      const S = monaco.MarkerSeverity;
      if (severity === 1) return S.Error;
      if (severity === 2) return S.Warning;
      if (severity === 3) return S.Info;
      return S.Hint;
    }

    function toMarker(monaco, diag) {
      const r = diag.range || { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } };
      let endLine = r.end.line + 1;
      let endColumn = r.end.character + 1;
      const startLine = r.start.line + 1;
      const startColumn = r.start.character + 1;
      if (endLine === startLine && endColumn <= startColumn) endColumn = startColumn + 1;
      return {
        severity: markerSeverity(monaco, diag.severity),
        startLineNumber: startLine,
        startColumn: startColumn,
        endLineNumber: endLine,
        endColumn: endColumn,
        message: String(diag.message || ''),
        source: diag.source || 'jdtls',
        code: diag.code != null ? String(typeof diag.code === 'object' ? (diag.code.value != null ? diag.code.value : '') : diag.code) : undefined
      };
    }

    function ensureFallbackDiagEl() {
      if (fallbackDiagEl) return fallbackDiagEl;
      fallbackDiagEl = document.createElement('div');
      fallbackDiagEl.id = 'lsp-diagnostics';
      fallbackDiagEl.className = 'lsp-diagnostics';
      fallbackDiagEl.hidden = true;
      (shell || document.body).appendChild(fallbackDiagEl);
      fallbackDiagEl.addEventListener('click', function (event) {
        const btn = event.target.closest('[data-lsp-diag-index]');
        if (!btn || !textarea) return;
        const list = diagnosticsByFile.get(currentFile) || [];
        const diag = list[Number(btn.dataset.lspDiagIndex)];
        if (!diag || !diag.range) return;
        const off = offsetForPosition(textarea.value, diag.range.start.line, diag.range.start.character);
        const end = offsetForPosition(textarea.value, diag.range.end.line, diag.range.end.character);
        textarea.focus();
        textarea.selectionStart = off;
        textarea.selectionEnd = Math.max(off, end);
        const cs = getComputedStyle(textarea);
        const lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.65);
        textarea.scrollTop = Math.max(0, diag.range.start.line * lh - textarea.clientHeight / 2);
        if (gutter) gutter.scrollTop = textarea.scrollTop;
        updateCursorFromTextarea();
      });
      return fallbackDiagEl;
    }

    function renderDiagnostics() {
      const list = diagnosticsByFile.get(currentFile) || [];
      if (isMonacoActive()) {
        hideFallbackDiag();
        const model = monacoEditor.getModel();
        if (model && monacoApi) {
          monacoApi.editor.setModelMarkers(model, 'java-lsp', list.map(function (d) { return toMarker(monacoApi, d); }));
        }
        return;
      }
      if (!list.length) {
        hideFallbackDiag();
        return;
      }
      const el = ensureFallbackDiagEl();
      const esc = JA.escapeHtml;
      el.innerHTML = '<div class="lsp-diag-head">' + list.length + ' diagnostic' + (list.length > 1 ? 's' : '') + ' jdtls</div>' +
        list.slice(0, 30).map(function (d, idx) {
          const line = d.range && d.range.start ? d.range.start.line + 1 : 1;
          const col = d.range && d.range.start ? d.range.start.character + 1 : 1;
          const sev = d.severity || 1;
          return '<button type="button" class="lsp-diag-item lsp-diag-sev-' + sev + '" data-lsp-diag-index="' + idx + '">' +
            '<span class="lsp-diag-pos">L' + line + ':' + col + '</span>' +
            '<span class="lsp-diag-msg">' + esc(severityLabel(sev) + ' — ' + (d.message || '')) + '</span></button>';
        }).join('');
      el.hidden = false;
    }

    function hideFallbackDiag() {
      if (fallbackDiagEl) fallbackDiagEl.hidden = true;
    }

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

    function textareaCaretMetrics() {
      const cs = getComputedStyle(textarea);
      const rect = textarea.getBoundingClientRect();
      const fontSize = parseFloat(cs.fontSize) || 13;
      const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.65;
      const padLeft = parseFloat(cs.paddingLeft) || 0;
      const padTop = parseFloat(cs.paddingTop) || 0;
      const measure = textareaCaretMetrics._canvas || (textareaCaretMetrics._canvas = document.createElement('canvas'));
      const ctx = measure.getContext('2d');
      ctx.font = (cs.fontWeight || '400') + ' ' + fontSize + 'px ' + (cs.fontFamily || 'monospace');
      const charWidth = ctx.measureText('MMMMMMMMMM').width / 10 || fontSize * 0.6;
      const before = textarea.value.slice(0, textarea.selectionStart || 0);
      const lines = before.split('\n');
      const line = lines.length - 1;
      const col = lines[lines.length - 1].length;
      return {
        x: rect.left + padLeft + col * charWidth - textarea.scrollLeft,
        y: rect.top + padTop + line * lineHeight - textarea.scrollTop,
        lineHeight: lineHeight,
        charWidth: charWidth,
        rect: rect
      };
    }

    function ensureFallbackSuggestEl() {
      if (fallbackSuggestEl) return fallbackSuggestEl;
      fallbackSuggestEl = document.createElement('div');
      fallbackSuggestEl.className = 'lsp-suggest';
      fallbackSuggestEl.setAttribute('role', 'listbox');
      fallbackSuggestEl.setAttribute('aria-label', 'Suggestions LSP');
      fallbackSuggestEl.hidden = true;
      document.body.appendChild(fallbackSuggestEl);
      fallbackSuggestEl.addEventListener('mousedown', function (event) {
        event.preventDefault();
      });
      fallbackSuggestEl.addEventListener('click', function (event) {
        const row = event.target.closest('[data-suggest-index]');
        if (!row) return;
        acceptFallbackSuggestion(Number(row.dataset.suggestIndex));
      });
      return fallbackSuggestEl;
    }

    function renderFallbackSuggest() {
      if (!fallbackSuggest) return;
      ensureFallbackSuggestEl();
      const esc = JA.escapeHtml;
      const items = fallbackSuggest.items;
      const active = fallbackSuggest.index;
      let html = '';
      const max = Math.min(items.length, 60);
      for (let i = 0; i < max; i++) {
        const it = items[i];
        const label = it.label != null ? String(it.label) : '';
        const detail = it.detail ? String(it.detail) : '';
        html += '<button type="button" role="option" aria-selected="' + (i === active) + '" class="lsp-suggest-item' + (i === active ? ' is-active' : '') + '" data-suggest-index="' + i + '">' +
          '<span class="lsp-suggest-label">' + esc(label) + '</span>' +
          (detail ? '<span class="lsp-suggest-detail">' + esc(detail) + '</span>' : '') +
          '</button>';
      }
      fallbackSuggestEl.innerHTML = html;
      fallbackSuggestEl.hidden = false;
      const m = textareaCaretMetrics();
      const width = Math.min(360, Math.max(220, m.rect.width - 20));
      fallbackSuggestEl.style.width = width + 'px';
      const height = Math.min(240, fallbackSuggestEl.scrollHeight || (max * 30 + 8));
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, m.x));
      let top = m.y + m.lineHeight + 2;
      if (top + height > window.innerHeight - 8) top = Math.max(8, m.y - height - 2);
      fallbackSuggestEl.style.left = left + 'px';
      fallbackSuggestEl.style.top = top + 'px';
      const activeEl = fallbackSuggestEl.querySelector('.is-active');
      if (activeEl && activeEl.scrollIntoView) activeEl.scrollIntoView({ block: 'nearest' });
    }

    async function requestFallbackSuggest(manual) {
      if (isMonacoActive() || !textarea) return;
      if (!JA.LSP || !JA.LSP.isReady()) {
        if (manual) JA.toast('LSP Java en cours de démarrage…', 1500);
        return;
      }
      const seq = ++suggestSeq;
      const at = textarea.selectionStart || 0;
      const pos = positionForOffset(textarea.value, at);
      let result;
      try {
        result = await JA.LSP.complete(currentFile, pos.line, pos.character);
      } catch (_e) {
        result = null;
      }
      if (seq !== suggestSeq || isMonacoActive()) return;
      if ((textarea.selectionStart || 0) !== at) return;
      const items = result ? (Array.isArray(result) ? result : (result.items || [])) : [];
      if (!items.length) {
        if (fallbackSuggestEl) fallbackSuggestEl.hidden = true;
        fallbackSuggest = null;
        return;
      }
      fallbackSuggest = { items: items, index: 0, file: currentFile, at: at };
      renderFallbackSuggest();
    }

    function acceptFallbackSuggestion(index) {
      if (!fallbackSuggest || !textarea) return;
      const item = fallbackSuggest.items[index];
      if (!item) return;
      const text = textarea.value;
      let start = textarea.selectionStart || 0;
      let end = textarea.selectionEnd || 0;
      let insert = item.insertText != null ? item.insertText : (item.label || '');
      if (item.textEdit && typeof item.textEdit.newText === 'string') {
        insert = item.textEdit.newText;
        const r = item.textEdit.range || item.textEdit.insert || item.textEdit.replace;
        if (r && r.start && r.end) {
          start = offsetForPosition(text, r.start.line, r.start.character);
          end = offsetForPosition(text, r.end.line, r.end.character);
        }
      } else {
        let s = start;
        while (s > 0 && /[A-Za-z0-9_$]/.test(text.charAt(s - 1))) s--;
        start = s;
        end = Math.max(start, end);
      }
      if (item.insertTextFormat === 2 || /\$\{?\d+/.test(String(insert))) insert = stripSnippet(insert);
      textarea.setRangeText(String(insert), start, end, 'end');
      hideFallbackPopups();
      updateGutter();
      updateCursorFromTextarea();
      onChange(textarea.value);
      if (JA.LSP) JA.LSP.didChange(currentFile, textarea.value);
      textarea.focus();
    }

    function scheduleFallbackSuggest() {
      clearTimeout(suggestTimer);
      if (isMonacoActive() || !textarea || document.activeElement !== textarea) return;
      if (!JA.LSP || !JA.LSP.isReady()) return;
      const pos = textarea.selectionStart || 0;
      const ch = textarea.value.charAt(pos - 1);
      if (!ch || !/[A-Za-z0-9_$.@]/.test(ch)) return;
      suggestTimer = setTimeout(function () { requestFallbackSuggest(false); }, 260);
    }

    async function showFallbackHover() {
      if (isMonacoActive() || !textarea) return;
      if (!JA.LSP || !JA.LSP.isReady()) {
        JA.toast('LSP Java en cours de démarrage…', 1500);
        return;
      }
      const at = textarea.selectionStart || 0;
      const pos = positionForOffset(textarea.value, at);
      let result;
      try {
        result = await JA.LSP.hover(currentFile, pos.line, pos.character);
      } catch (_e) {
        result = null;
      }
      if (!fallbackHoverEl) {
        fallbackHoverEl = document.createElement('div');
        fallbackHoverEl.className = 'lsp-hover';
        fallbackHoverEl.hidden = true;
        document.body.appendChild(fallbackHoverEl);
      }
      const text = result && result.contents != null ? lspMarkdown(result.contents) : '';
      if (!text) {
        fallbackHoverEl.hidden = true;
        return;
      }
      fallbackHoverEl.innerHTML = JA.md && JA.md.render ? JA.md.render(text) : JA.escapeHtml(text);
      fallbackHoverEl.hidden = false;
      const m = textareaCaretMetrics();
      const width = Math.min(420, Math.max(240, m.rect.width - 20));
      fallbackHoverEl.style.width = width + 'px';
      const height = Math.min(260, fallbackHoverEl.scrollHeight || 80);
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, m.x));
      let top = m.y + m.lineHeight + 4;
      if (top + height > window.innerHeight - 8) top = Math.max(8, m.y - height - 4);
      fallbackHoverEl.style.left = left + 'px';
      fallbackHoverEl.style.top = top + 'px';
    }

    function handleFallbackKeydown(event) {
      if (!textarea) return false;
      const suggestOpen = fallbackSuggest && fallbackSuggestEl && !fallbackSuggestEl.hidden;
      if (suggestOpen) {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          fallbackSuggest.index = Math.min(fallbackSuggest.items.length - 1, fallbackSuggest.index + 1);
          renderFallbackSuggest();
          return true;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          fallbackSuggest.index = Math.max(0, fallbackSuggest.index - 1);
          renderFallbackSuggest();
          return true;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault();
          acceptFallbackSuggestion(fallbackSuggest.index);
          return true;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          hideFallbackPopups();
          return true;
        }
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === 'Space' || event.key === ' ')) {
        event.preventDefault();
        clearTimeout(suggestTimer);
        requestFallbackSuggest(true);
        return true;
      }
      if (event.key === 'F1' || (event.ctrlKey && event.shiftKey && (event.code === 'Space' || event.key === ' '))) {
        event.preventDefault();
        showFallbackHover();
        return true;
      }
      if (event.key === 'Escape' && fallbackHoverEl && !fallbackHoverEl.hidden) {
        fallbackHoverEl.hidden = true;
        return true;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Home' || event.key === 'End') {
        hideFallbackPopups();
      }
      return false;
    }

    // Fallback textarea listeners (also active if a script modifies #code-editor)
    if (textarea) {
      fallbackKeydownHandler = handleFallbackKeydown;
      textarea.addEventListener('input', function () {
        updateGutter();
        updateCursorFromTextarea();
        if (monacoEditor && !suppressChange && monacoEditor.getValue() !== textarea.value) {
          suppressChange = true;
          monacoEditor.setValue(textarea.value);
          suppressChange = false;
        }
        onChange(textarea.value);
        if (JA.LSP) JA.LSP.didChange(currentFile, textarea.value);
        scheduleFallbackSuggest();
      });

      textarea.addEventListener('scroll', function () {
        if (gutter) gutter.scrollTop = textarea.scrollTop;
        hideFallbackPopups();
      }, { passive: true });

      textarea.addEventListener('keydown', function (event) {
        if (fallbackKeydownHandler && fallbackKeydownHandler(event)) return;
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          const res = transformLines(textarea.value, textarea.selectionStart, textarea.selectionEnd, event.shiftKey ? 'unindent' : 'indent');
          textarea.value = res.value;
          textarea.selectionStart = res.selStart;
          textarea.selectionEnd = res.selEnd;
          updateGutter();
          onChange(textarea.value);
          if (JA.LSP) JA.LSP.didChange(currentFile, textarea.value);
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
          if (JA.LSP) JA.LSP.didChange(currentFile, textarea.value);
        }
      });

      ['keyup', 'click', 'select', 'focus'].forEach(function (evt) {
        textarea.addEventListener(evt, updateCursorFromTextarea);
      });
      textarea.addEventListener('click', function () { hideFallbackPopups(); });
      textarea.addEventListener('blur', function () {
        clearTimeout(suggestTimer);
        if (fallbackSuggestEl) fallbackSuggestEl.hidden = true;
        if (fallbackHoverEl) fallbackHoverEl.hidden = true;
        fallbackSuggest = null;
      });
    }

    if (JA.LSP && JA.LSP.onDiagnostics) {
      JA.LSP.onDiagnostics(function (info) {
        diagnosticsByFile.set(info.filePath, info.diagnostics || []);
        if (info.filePath === currentFile) renderDiagnostics();
      });
    }

    const controller = {
      isMonaco: function () { return isMonacoActive(); },
      getFile: function () { return currentFile; },
      getValue: function () {
        if (monacoEditor) return monacoEditor.getValue();
        return textarea ? textarea.value : '';
      },
      setValue: function (val, filePath) {
        const text = val == null ? '' : String(val);
        currentFile = filePath || currentFile;
        suppressChange = true;
        hideFallbackPopups();
        if (textarea) {
          textarea.value = text;
          updateGutter();
        }
        if (monacoEditor && monacoApi) {
          const model = monacoEditor.getModel();
          if (model) {
            const lang = languageForFile(currentFile);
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
        if (JA.LSP && JA.LSP.setActiveFile) JA.LSP.setActiveFile(currentFile);
        renderDiagnostics();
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
    if (JA.LSP && JA.LSP.setActiveFile) JA.LSP.setActiveFile(currentFile);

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
          registerLspProviders(monaco, function () { return currentFile; });

          hideFallbackPopups();
          if (fallbackWrap) fallbackWrap.classList.add('hidden');
          container.classList.remove('hidden');

          const currentText = textarea ? textarea.value : (opts.initialValue || '');
          const fontSpec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace", ligatures: false };
          const fontSize = (JA.state && JA.state.editorFontSize) || 13;

          monacoEditor = monaco.editor.create(container, {
            value: currentText,
            language: languageForFile(currentFile),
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
            wordBasedSuggestions: 'off',
            fixedOverflowWidgets: true,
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
            if (JA.LSP) JA.LSP.didChange(currentFile, val);
          });

          monacoEditor.onDidChangeCursorPosition(function (e) {
            if (e && e.position) {
              onCursor(e.position.lineNumber, e.position.column);
            }
          });

          monacoEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, function () {
            onRun();
          });
          monacoEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Space, function () {
            monacoEditor.trigger('lsp', 'editor.action.triggerSuggest', {});
          });

          renderDiagnostics();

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
