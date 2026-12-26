/* ==========================================================================
   Academy Core — Adaptation des thèmes CSS du site pour Monaco Editor
   Partagé entre les éditeurs Java, SQL et les futurs cours.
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

  JA.applyMonacoTheme = function (monaco, themeName, extraRulesFn) {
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

    const palette = { surface, elevated, text, secondary, muted, accent, colorEnabled, kw, type, str, num, comment, anno };
    const rules = [
      { token: '', foreground: text, background: surface },
      { token: 'comment', foreground: comment, fontStyle: 'italic' },
      { token: 'keyword', foreground: kw, fontStyle: colorEnabled ? 'bold' : '' },
      { token: 'type', foreground: type },
      { token: 'string', foreground: str },
      { token: 'number', foreground: num },
      { token: 'operator', foreground: colorEnabled ? kw : secondary },
      { token: 'delimiter', foreground: muted },
      { token: 'identifier', foreground: text }
    ];

    if (typeof extraRulesFn === 'function') {
      const extra = extraRulesFn(palette);
      if (Array.isArray(extra)) extra.forEach(function (r) { rules.push(r); });
    }

    const name = themeName || 'academy-site';
    monaco.editor.defineTheme(name, {
      base: isLightHex(surface) ? 'vs' : 'vs-dark',
      inherit: true,
      rules: rules,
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
        'editorHoverWidget.background': '#' + elevated,
        'editorHoverWidget.border': '#' + text + '1c',
        'editorWidget.background': '#' + elevated,
        'editorWidget.border': '#' + text + '1c',
        'scrollbarSlider.background': '#' + text + '14',
        'scrollbarSlider.hoverBackground': '#' + text + '24'
      }
    });

    monaco.editor.setTheme(name);
  };
})(window.JA = window.JA || {});
