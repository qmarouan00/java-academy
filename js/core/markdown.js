/* ==========================================================================
   Java Academy — Mini moteur Markdown (sans dépendance)
   Gère : titres, paragraphes, gras/italique, code inline, blocs de code,
   tableaux, listes imbriquées, citations, callouts :::type et coloration Java.
   ========================================================================== */
(function (global) {
  'use strict';

  const CALLOUT_META = {
    exam: { fallback: 'À retenir pour l’examen' },
    tip: { fallback: 'Astuce' },
    astuce: { fallback: 'Astuce' },
    warning: { fallback: 'Attention' },
    piege: { fallback: 'Piège classique' },
    definition: { fallback: 'Définition' },
    info: { fallback: 'Bon à savoir' },
    memo: { fallback: 'Moyen mnémotechnique' },
    analogie: { fallback: 'En mots simples' },
    refs: { fallback: 'Références cours & documentation' },
    diagram: { fallback: 'Schéma' },
    enonce: { fallback: 'Énoncé officiel du TD' },
    correction: { fallback: 'Correction' },
    source: { fallback: 'Extrait du support officiel (PDF)' },
    simplex: { fallback: 'Tableau du Simplexe' },
    'ro-visual': { fallback: 'Visualisation mathématique' }
  };

  const JAVA_KEYWORDS = 'abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|extends|final|finally|float|for|goto|if|implements|import|instanceof|int|interface|long|native|new|package|private|protected|public|return|short|static|strictfp|super|switch|synchronized|this|throw|throws|transient|try|void|volatile|while|var|record|sealed|permits|yield|true|false|null';

  const SQL_KEYWORDS = 'SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TABLE|DATABASE|VIEW|INDEX|TRIGGER|PROCEDURE|FUNCTION|EVENT|SCHEMA|PRIMARY|KEY|FOREIGN|REFERENCES|UNIQUE|NOT|NULL|DEFAULT|CHECK|CONSTRAINT|AUTO_INCREMENT|AUTOINCREMENT|JOIN|INNER|LEFT|RIGHT|OUTER|FULL|CROSS|ON|USING|GROUP|BY|HAVING|ORDER|ASC|DESC|LIMIT|OFFSET|DISTINCT|AS|IN|BETWEEN|LIKE|IS|AND|OR|EXISTS|UNION|ALL|CASE|WHEN|THEN|ELSE|END|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|START|TRANSACTION|DECLARE|CURSOR|OPEN|FETCH|CLOSE|HANDLER|CONTINUE|EXIT|FOR|EACH|ROW|BEFORE|AFTER|NEW|OLD|IF|ELSEIF|WHILE|REPEAT|UNTIL|LOOP|LEAVE|ITERATE|CALL|RETURN|RETURNS|DETERMINISTIC|DELIMITER|GRANT|REVOKE|USER|IDENTIFIED|PRIVILEGES|TO|WITH|OPTION|FLUSH|EXPLAIN|ANALYZE|PREPARE|EXECUTE|DEALLOCATE|SIGNAL|SQLSTATE|ENGINE|CHARSET|INT|INTEGER|VARCHAR|CHAR|TEXT|DATE|DATETIME|TIMESTAMP|DECIMAL|FLOAT|DOUBLE|BOOLEAN|TINYINT|BIGINT|COUNT|SUM|AVG|MIN|MAX|COALESCE|IFNULL|CONCAT|NOW|CURDATE|DATEDIFF|SUBSTRING|UPPER|LOWER|ROUND|TRUE|FALSE';

  const MONGO_KEYWORDS = 'db|use|show|dbs|collections|find|findOne|insertOne|insertMany|updateOne|updateMany|deleteOne|deleteMany|aggregate|countDocuments|createIndex|getIndexes|drop|sort|limit|skip|pretty|true|false|null';

  function highlightSql(code) {
    const re = new RegExp(
      '(--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/|#[^\\n]*)' + // 1 commentaires
      '|(\'(?:\\\\.|[^\'\\\\])*\'|"(?:\\\\.|[^"\\\\])*")' + // 2 chaînes
      '|(`[^`]+`)' + // 3 identifiants backtick
      '|\\b(' + SQL_KEYWORDS + ')\\b' + // 4 mots-clés SQL
      '|(\\b\\d+(?:\\.\\d+)?\\b)', // 5 nombres
      'gi'
    );
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      if (m[1]) out += '<span class="tok-comment">' + escapeHtml(m[1]) + '</span>';
      else if (m[2]) out += '<span class="tok-string">' + escapeHtml(m[2]) + '</span>';
      else if (m[3]) out += '<span class="tok-anno">' + escapeHtml(m[3]) + '</span>';
      else if (m[4]) out += '<span class="tok-keyword">' + escapeHtml(m[4]) + '</span>';
      else if (m[5]) out += '<span class="tok-number">' + escapeHtml(m[5]) + '</span>';
      else out += escapeHtml(m[0]);
      last = re.lastIndex;
    }
    out += escapeHtml(code.slice(last));
    return out;
  }

  function highlightMongo(code) {
    const re = new RegExp(
      '(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)' + // 1 commentaires
      '|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')' + // 2 chaînes
      '|(\\$[A-Za-z_]\\w*)' + // 3 opérateurs Mongo ($gt, $set, $group...)
      '|\\b(' + MONGO_KEYWORDS + ')\\b' + // 4 méthodes/mots-clés
      '|(\\b\\d+(?:\\.\\d+)?\\b)', // 5 nombres
      'g'
    );
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      if (m[1]) out += '<span class="tok-comment">' + escapeHtml(m[1]) + '</span>';
      else if (m[2]) out += '<span class="tok-string">' + escapeHtml(m[2]) + '</span>';
      else if (m[3]) out += '<span class="tok-anno">' + escapeHtml(m[3]) + '</span>';
      else if (m[4]) out += '<span class="tok-keyword">' + escapeHtml(m[4]) + '</span>';
      else if (m[5]) out += '<span class="tok-number">' + escapeHtml(m[5]) + '</span>';
      else out += escapeHtml(m[0]);
      last = re.lastIndex;
    }
    out += escapeHtml(code.slice(last));
    return out;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** Coloration syntaxique Java légère et sûre (échappe le HTML). */
  function highlightJava(code) {
    const re = new RegExp(
      '(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)' + // 1 commentaires
      '|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')' + // 2 chaînes / chars
      '|(@[A-Za-z_]\\w*)' + // 3 annotations
      '|\\b(' + JAVA_KEYWORDS + ')\\b' + // 4 mots-clés
      '|(\\b\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?[fFdDlL]?\\b)', // 5 nombres
      'g'
    );
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      if (m[1]) out += '<span class="tok-comment">' + escapeHtml(m[1]) + '</span>';
      else if (m[2]) out += '<span class="tok-string">' + escapeHtml(m[2]) + '</span>';
      else if (m[3]) out += '<span class="tok-anno">' + escapeHtml(m[3]) + '</span>';
      else if (m[4]) out += '<span class="tok-keyword">' + escapeHtml(m[4]) + '</span>';
      else if (m[5]) out += '<span class="tok-number">' + escapeHtml(m[5]) + '</span>';
      else out += escapeHtml(m[0]);
      last = re.lastIndex;
    }
    out += escapeHtml(code.slice(last));
    return out;
  }

  /** Rendu d'une ligne / d'un fragment Markdown inline. */
  const UML_KEYWORDS = 'type|dir|direction|title|caption|system|actor|uc|usecase|pkg|package|class|object|interface|abstract|note|participant|alt|opt|loop|par|break|critical|else|end|ref|destroy|state|decision|junction|history|composite|group|lane|partition|swimlane|endlane|start|flowend|action|merge|fork|join|buffer|datastore|exception|entry|exit|do|on|initial|final|stereotype|field|method';

  function highlightUml(code) {
    const re = new RegExp(
      '(#[^\\n]*)' + // 1 commentaires
      '|("(?:\\\\.|[^"\\\\\\n])*")' + // 2 chaînes / cardinalités
      '|(<<[^>]+>>|«[^»]+»|\\[[^\\]\\n]+\\])' + // 3 stéréotypes & gardes
      '|(<\\|--|--\\|>|\\.\\.\\|>|<--\\.\\.|\\*--|o--|\\.\\.>|~>|-->|->>|->|--|\\.\\.)' + // 4 opérateurs UML
      '|\\b(' + UML_KEYWORDS + ')\\b', // 5 mots-clés DSL
      'g'
    );
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      if (m[1]) out += '<span class="tok-comment">' + escapeHtml(m[1]) + '</span>';
      else if (m[2]) out += '<span class="tok-string">' + escapeHtml(m[2]) + '</span>';
      else if (m[3]) out += '<span class="tok-anno">' + escapeHtml(m[3]) + '</span>';
      else if (m[4]) out += '<span class="tok-type">' + escapeHtml(m[4]) + '</span>';
      else if (m[5]) out += '<span class="tok-keyword">' + escapeHtml(m[5]) + '</span>';
      else out += escapeHtml(m[0]);
      last = re.lastIndex;
    }
    out += escapeHtml(code.slice(last));
    return out;
  }

  function renderMathFallback(tex, displayMode) {
    let s = escapeHtml(String(tex || '').trim());
    // Basic LaTeX environments (aligned / cases / array / bmatrix)
    s = s.replace(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g, function (_m, body) {
      return '<span class="math-cases"><span class="math-brace">{</span><span class="math-cases-body">' + body.replace(/\\\\/g, '<br>') + '</span></span>';
    });
    s = s.replace(/\\begin\{(?:aligned|align\*?|gather\*?)\}([\s\S]*?)\\end\{(?:aligned|align\*?|gather\*?)\}/g, function (_m, body) {
      return '<span class="math-aligned">' + body.replace(/&amp;/g, ' ').replace(/\\\\/g, '<br>') + '</span>';
    });
    s = s.replace(/\\text\{([^}]*)\}/g, '<span class="math-text">$1</span>');
    s = s.replace(/\\mathbf\{([^}]*)\}/g, '<strong>$1</strong>');
    s = s.replace(/\\mathbb\{([A-Z])\}/g, function (_m, ch) {
      const map = { R: 'ℝ', Z: 'ℤ', N: 'ℕ', Q: 'ℚ' };
      return map[ch] || ch;
    });
    // Fractions \frac{a}{b}
    for (let k = 0; k < 3; k++) {
      s = s.replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, '<span class="math-frac"><span class="math-num">$1</span><span class="math-den">$2</span></span>');
    }
    const sym = {
      '\\le': '≤', '\\leq': '≤', '\\ge': '≥', '\\geq': '≥', '\\ne': '≠', '\\neq': '≠',
      '\\approx': '≈', '\\equiv': '≡', '\\in': '∈', '\\notin': '∉', '\\subset': '⊂', '\\subseteq': '⊆',
      '\\cup': '∪', '\\cap': '∩', '\\emptyset': '∅', '\\infty': '∞',
      '\\times': '×', '\\cdot': '·', '\\pm': '±', '\\mp': '∓', '\\star': '★',
      '\\to': '→', '\\rightarrow': '→', '\\leftarrow': '←', '\\Rightarrow': '⇒', '\\implies': '⇒', '\\iff': '⇔', '\\leftrightarrow': '↔',
      '\\forall': '∀', '\\exists': '∃', '\\sum': '∑', '\\prod': '∏',
      '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ', '\\Delta': 'Δ',
      '\\theta': 'θ', '\\lambda': 'λ', '\\mu': 'μ', '\\pi': 'π', '\\sigma': 'σ', '\\omega': 'ω', '\\Omega': 'Ω',
      '\\lfloor': '⌊', '\\rfloor': '⌋', '\\lceil': '⌈', '\\rceil': '⌉',
      '\\left': '', '\\right': '', '\\quad': '&ensp;', '\\qquad': '&emsp;', '\\,': '&#8201;', '\\;': '&nbsp;', '\\!': '',
      '\\{': '{', '\\}': '}', '\\$': '$', '\\max': 'max', '\\min': 'min', '\\arg': 'arg', '\\log': 'log', '\\ln': 'ln', '\\deg': 'deg', '\\text': ''
    };
    Object.keys(sym).forEach(function (k) {
      s = s.split(k).join(sym[k]);
    });
    s = s.replace(/\\tilde\{([^}]*)\}/g, '$1&#771;');
    s = s.replace(/\\vec\{([^}]*)\}/g, '$1&#8407;');
    s = s.replace(/\\bar\{([^}]*)\}/g, '<span style="text-decoration:overline">$1</span>');
    s = s.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>');
    s = s.replace(/\^([A-Za-z0-9*+-])/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>');
    s = s.replace(/_([A-Za-z0-9*+-])/g, '<sub>$1</sub>');
    const tag = displayMode ? 'div' : 'span';
    return '<' + tag + ' class="ro-math ro-math-fallback' + (displayMode ? ' is-display' : ' is-inline') + '" data-tex="' + escapeHtml(tex) + '" data-display="' + (displayMode ? '1' : '0') + '">' + s + '</' + tag + '>';
  }

  function renderMath(tex, displayMode) {
    const clean = String(tex || '').trim();
    if (!clean) return '';
    if (global.katex && typeof global.katex.renderToString === 'function') {
      try {
        const html = global.katex.renderToString(clean, {
          displayMode: Boolean(displayMode),
          throwOnError: false,
          strict: false
        });
        return displayMode
          ? '<div class="ro-math is-display is-katex">' + html + '</div>'
          : '<span class="ro-math is-inline is-katex">' + html + '</span>';
      } catch (_e) { /* fallback below */ }
    }
    return renderMathFallback(clean, displayMode);
  }

  function renderInline(text) {
    const tokens = [];
    function stash(html) {
      tokens.push(html);
      return '\u0001' + (tokens.length - 1) + '\u0001';
    }
    // 1. Protect inline code first
    let s = String(text).replace(/`([^`]+)`/g, function (_m, c) {
      return stash('<code>' + escapeHtml(c) + '</code>');
    });
    // 2. Protect display math $$...$$ and \[...\] inside a line
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, function (_m, tex) {
      return stash(renderMath(tex, true));
    });
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, function (_m, tex) {
      return stash(renderMath(tex, true));
    });
    // 3. Protect inline math \(...\) and $...$ (non-space start/end, not escaped \$ and not followed by digit like $5)
    s = s.replace(/\\\(([\s\S]+?)\\\)/g, function (_m, tex) {
      return stash(renderMath(tex, false));
    });
    s = s.replace(/(^|[^\\])\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/g, function (_m, pre, tex) {
      return pre + stash(renderMath(tex, false));
    });
    // Unescape literal \$
    s = s.replace(/\\\$/g, '$');

    s = escapeHtml(s);
    // Typographie française : espace insécable avant ? ! : ; » et après « pour éviter les retours orphelins
    s = s.replace(/ ([?!:;»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\[([^\]]+)\]\((#goto:[^\s)]+)\)/g, function (_m, label, href) {
      const isSnap = href.indexOf('snapshot=') !== -1;
      const ico = isSnap
        ? '<svg class="ai-jump-ico" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'
        : '<svg class="ai-jump-ico" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
      return '<a class="ai-jump-link' + (isSnap ? ' is-snapshot' : '') + '" href="' + href + '" data-ai-jump="' + href + '">' + ico + '<span>' + label + '</span></a>';
    });
    s = s.replace(/\[([^\]]+)\]\(([a-z0-9-]+\.html(?:#[^\s)]+)?)\)/gi, function (_m, label, href) {
      if (href.indexOf('#goto:') !== -1) {
        const isSnap = href.indexOf('snapshot=') !== -1;
        const ico = isSnap
          ? '<svg class="ai-jump-ico" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'
          : '<svg class="ai-jump-ico" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
        return '<a class="ai-jump-link' + (isSnap ? ' is-snapshot' : '') + '" href="' + href + '" data-ai-jump="' + href + '">' + ico + '<span>' + label + '</span></a>';
      }
      return '<a href="' + href + '">' + label + '</a>';
    });
    // Gras : autorise les asters simples imbriqués (ex. **WORA (*Write Once*)**).
    s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>');
    // Italique : bornes élargies pour fonctionner à l'intérieur d'un <strong>.
    s = s.replace(/(^|[\s(«"'>*])\*(?=\S)([^*\n]+?)\*(?=$|[\s).,;:!?»"<])/g, '$1<em>$2</em>');
    s = s.replace(/==([^=]+)==/g, '<mark>$1</mark>');
    s = s.replace(/\u0001(\d+)\u0001/g, function (_m, i) {
      return tokens[Number(i)];
    });
    return s;
  }

  function renderStructuredDiagram(raw) {
    const renderer = global.JavaAcademyDiagram;
    if (!renderer || !renderer.isStructuredSpec(raw)) return '';
    try {
      return renderer.render(raw);
    } catch (_e) {
      return '';
    }
  }

  function renderDiagramPending() {
    return (
      '<div class="diagram-block diagram-pending" role="status" aria-live="polite">' +
        '<span class="diagram-pending-dot" aria-hidden="true"></span>' +
        '<span class="diagram-pending-text">Génération du schéma…</span>' +
      '</div>'
    );
  }

  function renderDiagramFallback(code, reason) {
    return (
      '<div class="diagram-fallback">' +
        '<div class="diagram-fallback-note">' + escapeHtml(reason || 'Impossible d’afficher ce schéma (JSON invalide).') + '</div>' +
        '<div class="code-block diagram">' +
          '<div class="code-head"><span class="code-lang">diagram</span>' +
          '<button class="code-copy" type="button" data-copy-code>Copier</button></div>' +
          '<pre><code>' + escapeHtml(code) + '</code></pre>' +
        '</div>' +
      '</div>'
    );
  }

  function extractOuterJsonObject(text) {
    const start = text.indexOf('{');
    if (start === -1) return '';
    let depth = 0;
    let inStr = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text.charAt(i);
      if (inStr) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) return text.slice(start, i + 1);
      }
    }
    return text.slice(start);
  }

  /**
   * Strict JSON parsing boundary (no regex JSON string mutation hacks).
   * Extracts the outer balanced JSON object from a fenced/bare block and parses
   * strictly with JSON.parse().
   */
  function parseDiagramJson(raw) {
    const text = String(raw || '').replace(/^\uFEFF/, '').trim();
    const candidate = extractOuterJsonObject(text);
    if (!candidate) return { ok: false, error: 'no-json-object' };

    try {
      return { ok: true, spec: JSON.parse(candidate) };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'invalid-json' };
    }
  }

  function validateDiagramSpec(obj) {
    const renderer = global.JavaAcademyDiagram;
    if (renderer && typeof renderer.validateSpec === 'function') {
      return renderer.validateSpec(obj);
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { valid: false, reason: 'Objet JSON attendu.' };
    }
    const valid = Boolean(
      (Array.isArray(obj.nodes) && obj.nodes.length > 0) ||
      (Array.isArray(obj.boxes) && obj.boxes.length > 0) ||
      (Array.isArray(obj.participants) && obj.participants.length > 0) ||
      (Array.isArray(obj.classes) && obj.classes.length > 0) ||
      (Array.isArray(obj.stack) && obj.stack.length > 0) ||
      (Array.isArray(obj.heap) && obj.heap.length > 0) ||
      (Array.isArray(obj.states) && obj.states.length > 0) ||
      (obj.root && typeof obj.root === 'object') ||
      (String(obj.type || '').toLowerCase() === 'tree' && Array.isArray(obj.items) && obj.items.length > 0)
    );
    return valid ? { valid: true } : { valid: false, reason: 'Structure de schéma incomplète.' };
  }

  function looksLikeDiagramSpec(obj) {
    return validateDiagramSpec(obj).valid;
  }

  function looksLikePartialDiagramJson(raw) {
    const t = String(raw || '').trim();
    return t.indexOf('{') !== -1 && /"(?:nodes|boxes|direction|edges|links|root|participants|messages|classes|relations|stack|heap|states|transitions)"\s*:/.test(t);
  }

  function renderParsedDiagram(spec) {
    const renderer = global.JavaAcademyDiagram;
    if (!renderer || typeof renderer.render !== 'function') return '';
    try {
      const svg = renderer.render(spec);
      if (!svg) return '';
      if (global.JA && typeof global.JA.track === 'function') {
        const dType = (spec && spec.type) ? String(spec.type) : (spec && spec.classes ? 'class' : spec && spec.participants ? 'sequence' : spec && spec.states ? 'state' : spec && (spec.stack || spec.heap) ? 'memory' : spec && spec.boxes ? 'nested' : spec && spec.items ? 'tree' : 'flow');
        global.JA.track('diagram.render', dType, { ok: true });
      }
      const titleText = spec.title ? String(spec.title).trim() : '';
      const headHtml =
        '<div class="diagram-head">' +
          '<span class="diagram-title">' + escapeHtml(titleText || 'Schéma') + '</span>' +
          '<button class="diagram-zoom-btn" type="button" data-diagram-zoom title="Agrandir le schéma" aria-label="Agrandir le schéma">' +
            '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>' +
          '</button>' +
        '</div>';
      return '<div class="diagram-block">' + headHtml + '<div class="diagram-canvas">' + svg + '</div></div>';
    } catch (_err) {
      return '';
    }
  }

  function renderDiagramFence(code, blockOpts) {
    const opts = blockOpts || {};
    if (opts.closed === false) {
      if (opts.streaming === false) {
        const salvaged = parseDiagramJson(code);
        if (salvaged.ok && looksLikeDiagramSpec(salvaged.spec)) {
          const svgBlock = renderParsedDiagram(salvaged.spec);
          if (svgBlock) return svgBlock;
        }
        return renderDiagramFallback(code, 'Schéma incomplet (bloc non fermé).');
      }
      return renderDiagramPending();
    }

    const trimmed = String(code || '').trim();
    if (!trimmed) {
      return renderDiagramFallback(code, 'Schéma vide.');
    }

    // Structured JSON contract (strict JSON.parse + explicit schema validation)
    if (trimmed.indexOf('{') !== -1) {
      const parsed = parseDiagramJson(trimmed);
      if (!parsed.ok) {
        return renderDiagramFallback(code, 'Impossible d’afficher ce schéma (JSON invalide).');
      }
      const validation = validateDiagramSpec(parsed.spec);
      if (!validation.valid) {
        return renderDiagramFallback(code, 'Impossible d’afficher ce schéma (' + validation.reason + ').');
      }
      const rendered = renderParsedDiagram(parsed.spec);
      if (rendered) return rendered;
      return renderDiagramFallback(code, 'Erreur lors du rendu du schéma.');
    }

    // Structured DSL fallback (used in course chapters)
    const svg = renderStructuredDiagram(trimmed);
    if (svg) {
      const titleMatch = trimmed.match(/^\s*title\s*:\s*(.+)$/im);
      const diagTitle = titleMatch ? titleMatch[1].trim() : 'Schéma';
      return (
        '<div class="diagram-block">' +
          '<div class="diagram-head">' +
            '<span class="diagram-title">' + escapeHtml(diagTitle) + '</span>' +
            '<button class="diagram-zoom-btn" type="button" data-diagram-zoom title="Agrandir le schéma" aria-label="Agrandir le schéma">' +
              '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="diagram-canvas">' + svg + '</div>' +
        '</div>'
      );
    }

    return '';
  }

  function codeBlockHtml(code, lang, blockOpts) {
    const language = String(lang || 'text').toLowerCase().trim() || 'text';
    if (language === 'diagram' || language === 'diagram-json' || language === 'schema') {
      const rendered = renderDiagramFence(code, blockOpts);
      if (rendered) return rendered;
    }

    // Also intercept ```json or untagged fences when the model outputs our diagram JSON schema
    if (language === 'json' || language === 'text') {
      if (blockOpts && blockOpts.closed === false && blockOpts.streaming !== false && looksLikePartialDiagramJson(code)) {
        return renderDiagramPending();
      }
      const parsed = parseDiagramJson(code);
      if (parsed.ok && looksLikeDiagramSpec(parsed.spec)) {
        const rendered = renderParsedDiagram(parsed.spec);
        if (rendered) return rendered;
      }
    }

    const isJava = language === 'java' || language === 'jav';
    const isSql = language === 'sql' || language === 'mysql' || language === 'sqlite' || language === 'plsql';
    const isMongo = language === 'mongodb' || language === 'mongo' || language === 'mongosh' || language === 'js' || language === 'javascript';
    const isDiagram = language === 'diagram' || language === 'text' || language === 'txt' || language === 'ascii';
    const highlighted = isJava
      ? highlightJava(code)
      : (isSql ? highlightSql(code) : (isMongo ? highlightMongo(code) : escapeHtml(code)));
    const label = language === 'text' || language === 'txt' ? 'texte' : language;
    return (
      '<div class="code-block' + (isDiagram ? ' diagram' : '') + '">' +
        '<div class="code-head"><span class="code-lang">' + escapeHtml(label) + '</span>' +
        '<button class="code-copy" type="button" data-copy-code>Copier</button></div>' +
        '<pre><code>' + highlighted + '</code></pre>' +
      '</div>'
    );
  }

  function isFence(line) {
    return /^\s*(```|~~~)/.test(line);
  }

  function isTableSeparator(line) {
    return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
  }

  function splitTableRow(line) {
    let s = line.trim();
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
    return s.split('|').map(function (c) { return c.trim(); });
  }

  const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

  function isBlockStart(lines, i) {
    const line = lines[i];
    if (line == null) return false;
    const trimmed = line.trim();
    if (!trimmed) return true;
    if (isFence(line)) return true;
    if (/^(\$\$|\\\[)/.test(trimmed)) return true;
    if (/^:::\s*[a-zA-Z-]+/.test(trimmed)) return true;
    if (/^#{1,4}\s+/.test(trimmed)) return true;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return true;
    if (/^>\s?/.test(trimmed)) return true;
    if (LIST_RE.test(line)) return true;
    if (line.indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1])) return true;
    return false;
  }

  function parseListItems(items) {
    let html = '';
    const stack = []; // { indent, ordered }

    function closeList() {
      const top = stack.pop();
      html += '</li></' + (top.ordered ? 'ol' : 'ul') + '>';
    }

    for (let k = 0; k < items.length; k++) {
      const item = items[k];
      // Fermer les listes de niveau plus profond
      while (stack.length && item.indent < stack[stack.length - 1].indent) closeList();

      if (!stack.length) {
        stack.push({ indent: item.indent, ordered: item.ordered });
        html += '<' + (item.ordered ? 'ol' : 'ul') + '>';
      } else if (item.indent > stack[stack.length - 1].indent) {
        // Liste imbriquée dans le <li> précédent (non fermé)
        stack.push({ indent: item.indent, ordered: item.ordered });
        html += '<' + (item.ordered ? 'ol' : 'ul') + '>';
      } else {
        // Même niveau : fermer le li précédent (ou changer de type de liste)
        if (stack[stack.length - 1].ordered !== item.ordered) {
          closeList();
          stack.push({ indent: item.indent, ordered: item.ordered });
          html += '<' + (item.ordered ? 'ol' : 'ul') + '>';
        } else {
          html += '</li>';
        }
      }

      let text = item.text;
      let prefix = '';
      const task = text.match(/^\[([ xX])\]\s+(.*)$/);
      if (task) {
        prefix = '<input type="checkbox" disabled' + (task[1].toLowerCase() === 'x' ? ' checked' : '') + '> ';
        text = task[2];
      }
      html += '<li>' + prefix + renderInline(text);
    }

    while (stack.length) closeList();
    return html;
  }

  /** Transforme un tableau de lignes Markdown en HTML. */
  function parseBlocks(lines, opts) {
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // --- Ligne de fermeture ::: orpheline hors bloc ouvert ---
      if (/^:::\s*$/.test(trimmed)) {
        i++;
        continue;
      }

      // --- Bloc mathématique LaTeX $$ ... $$ ou \[ ... \] ---
      if (/^(\$\$|\\\[)/.test(trimmed)) {
        const isBracket = trimmed.startsWith('\\[');
        const closeRe = isBracket ? /\\\]\s*$/ : /\$\$\s*$/;
        const openLen = 2;
        if (closeRe.test(trimmed) && trimmed.length > 4) {
          out.push(renderMath(trimmed.slice(openLen).replace(closeRe, ''), true));
          i++;
          continue;
        }
        const mbuf = [];
        const firstAfter = trimmed.slice(openLen).trim();
        if (firstAfter) mbuf.push(firstAfter);
        i++;
        while (i < lines.length && !closeRe.test(lines[i].trim())) {
          mbuf.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          const lastBefore = lines[i].trim().replace(closeRe, '').trim();
          if (lastBefore) mbuf.push(lastBefore);
          i++;
        }
        out.push(renderMath(mbuf.join('\n'), true));
        continue;
      }

      // --- Bloc de code clôturé ---
      if (isFence(line)) {
        const fenceMatch = line.match(/^\s*(```|~~~)\s*([\w+-]*)(.*)$/);
        const fence = fenceMatch[1];
        const lang = fenceMatch[2] || 'text';
        const trailing = (fenceMatch[3] || '').trim();
        const buf = [];
        let closed = false;
        const closeLineRe = new RegExp('^\\s*' + fence);
        const closeTailRe = new RegExp(fence + '\\s*$');

        if (trailing) {
          if (closeTailRe.test(trailing)) {
            const inner = trailing.replace(closeTailRe, '').trim();
            if (inner) buf.push(inner);
            closed = true;
          } else if (trailing.charAt(0) === '{') {
            buf.push(trailing);
          }
        }

        i++;
        while (!closed && i < lines.length) {
          if (closeLineRe.test(lines[i])) {
            closed = true;
            i++; // fermeture
            break;
          }
          if (closeTailRe.test(lines[i])) {
            const beforeFence = lines[i].replace(closeTailRe, '');
            if (beforeFence.trim()) buf.push(beforeFence);
            closed = true;
            i++;
            break;
          }
          buf.push(lines[i]);
          i++;
        }
        out.push(codeBlockHtml(buf.join('\n'), lang, {
          closed: closed,
          streaming: opts && typeof opts.streaming === 'boolean' ? opts.streaming : undefined
        }));
        continue;
      }

      // --- Bloc JSON de schéma nu (si le modèle oublie les backticks ```diagram) ---
      if (trimmed.charAt(0) === '{') {
        let depth = 0;
        let inStr = false;
        let escaped = false;
        let endIdx = -1;
        for (let j = i; j < lines.length; j++) {
          const ln = lines[j];
          for (let c = 0; c < ln.length; c++) {
            const ch = ln.charAt(c);
            if (inStr) {
              if (escaped) escaped = false;
              else if (ch === '\\') escaped = true;
              else if (ch === '"') inStr = false;
              continue;
            }
            if (ch === '"') inStr = true;
            else if (ch === '{') depth++;
            else if (ch === '}') {
              depth--;
              if (depth === 0) {
                endIdx = j;
                break;
              }
            }
          }
          if (endIdx !== -1) break;
        }

        if (endIdx !== -1) {
          const rawJsonBlock = lines.slice(i, endIdx + 1).join('\n');
          const parsedBare = parseDiagramJson(rawJsonBlock);
          if (parsedBare.ok && looksLikeDiagramSpec(parsedBare.spec)) {
            const renderedBare = renderParsedDiagram(parsedBare.spec);
            if (renderedBare) {
              out.push(renderedBare);
              i = endIdx + 1;
              continue;
            }
          }
        } else if (opts && opts.streaming === true) {
          const partialBare = lines.slice(i).join('\n');
          if (looksLikePartialDiagramJson(partialBare)) {
            out.push(renderDiagramPending());
            i = lines.length;
            continue;
          }
        }
      }

      // --- Callout :::type Titre ... ::: (gère l'imbrication ::: dans :::) ---
      const calloutMatch = trimmed.match(/^:::\s*([a-zA-Z-]+)(?:\s+(.*))?$/);
      if (calloutMatch) {
        const type = calloutMatch[1].toLowerCase();
        const customTitle = (calloutMatch[2] || '').trim();
        const buf = [];
        let depth = 1;
        let inInnerFence = false;
        let innerFenceTok = '';
        i++;
        while (i < lines.length) {
          const cur = lines[i];
          const lt = cur.trim();
          if (inInnerFence) {
            if (new RegExp('^\\s*' + innerFenceTok).test(cur)) {
              inInnerFence = false;
              innerFenceTok = '';
            }
            buf.push(cur);
            i++;
            continue;
          }
          const fm = cur.match(/^\s*(```|~~~)/);
          if (fm) {
            inInnerFence = true;
            innerFenceTok = fm[1];
            buf.push(cur);
            i++;
            continue;
          }
          if (/^:::\s*[a-zA-Z-]+/.test(lt)) {
            depth++;
            buf.push(cur);
            i++;
            continue;
          }
          if (/^:::\s*$/.test(lt)) {
            depth--;
            if (depth === 0) {
              i++; // fermeture ::: externe
              break;
            }
            buf.push(cur);
            i++;
            continue;
          }
          buf.push(cur);
          i++;
        }
        const meta = CALLOUT_META[type] || { fallback: 'Note' };
        const title = customTitle || meta.fallback;
        if (type === 'enonce') {
          const isExam = /examen|rattrapage|normale|contrôle/i.test(title);
          const items = [];
          let intro = [];
          let current = null;
          buf.forEach(function (rawLine) {
            const m = rawLine.match(/^###\s+(.+)$/);
            if (m) {
              if (current) items.push(current);
              current = { title: m[1].trim(), lines: [] };
            } else if (current) {
              current.lines.push(rawLine);
            } else {
              intro.push(rawLine);
            }
          });
          if (current) items.push(current);

          let enonceHtml = '<div class="td-enonce' + (isExam ? ' is-exam' : ' is-td') + '">';
          enonceHtml += '<div class="td-enonce-head">';
          enonceHtml += '<div class="td-enonce-meta-row">';
          enonceHtml += '<span class="td-enonce-badge' + (isExam ? ' is-exam' : '') + '">' + (isExam ? 'Examen officiel · FST Tétouan' : 'TD · Énoncé officiel · FST Tétouan') + '</span>';
          if (items.length) {
            enonceHtml += '<span class="td-enonce-count">' + items.length + (isExam ? ' questions' : ' exercices') + '</span>';
          }
          enonceHtml += '</div>';
          enonceHtml += '<h3 class="td-enonce-title">' + escapeHtml(title) + '</h3>';
          enonceHtml += '</div>';
          if (intro.join('').trim()) {
            enonceHtml += '<div class="td-enonce-intro">' + parseBlocks(intro) + '</div>';
          }
          if (items.length) {
            enonceHtml += '<div class="td-enonce-list">';
            items.forEach(function (it, idx) {
              const openAttr = idx === 0 ? ' open' : '';
              const num = String(idx + 1).padStart(2, '0');
              enonceHtml += '<details class="td-q-card"' + openAttr + '>';
              enonceHtml += '<summary class="td-q-summary">';
              enonceHtml += '<span class="td-q-num">' + num + '</span>';
              enonceHtml += '<span class="td-q-title">' + renderInline(it.title) + '</span>';
              enonceHtml += '</summary>';
              enonceHtml += '<div class="td-q-body">' + parseBlocks(it.lines) + '</div>';
              enonceHtml += '</details>';
            });
            enonceHtml += '</div>';
          }
          enonceHtml += '</div>';
          out.push(enonceHtml);
          continue;
        }

        if (type === 'correction') {
          const cleanLines = buf.filter(function (rawLine) {
            return !/^###\s+(Indice|Corrigé|Correction|Solution)\b/i.test(rawLine.trim());
          });
          let corrHtml = '<details class="corr-gate">';
          corrHtml += '<summary class="corr-gate-summary">';
          corrHtml += '<span class="corr-gate-label">Corrigé · ' + escapeHtml(title) + '</span>';
          corrHtml += '<span class="corr-gate-pill">Afficher</span>';
          corrHtml += '</summary>';
          corrHtml += '<div class="corr-gate-body">' + parseBlocks(cleanLines) + '</div>';
          corrHtml += '</details>';
          out.push(corrHtml);
          continue;
        }

        if (type === 'source') {
          const items = [];
          const notes = [];
          buf.forEach(function (rawLine) {
            const t = rawLine.trim();
            if (!t) return;
            const m = t.match(/^[-*]?\s*(assets\/[^\s|]+)(?:\s*\|\s*(.*))?$/);
            if (m) {
              items.push({ src: m[1].trim(), caption: (m[2] || '').trim() });
            } else {
              notes.push(rawLine);
            }
          });
          if (items.length) {
            const isStack = items.length > 1;
            const gridCls = isStack ? ' is-stack' : ' is-single';
            const firstCap = items[0].caption || '';

            // Option auteur : :::source open Titre, :::source Titre {open} ou {open} Titre
            let srcTitleText = customTitle;
            let srcOpen = !isStack;
            if (/^\{\s*open\s*\}\s*/i.test(srcTitleText)) {
              srcOpen = true;
              srcTitleText = srcTitleText.replace(/^\{\s*open\s*\}\s*/i, '').trim();
            }
            if (/\s*\{\s*open\s*\}\s*$/i.test(srcTitleText)) {
              srcOpen = true;
              srcTitleText = srcTitleText.replace(/\s*\{\s*open\s*\}\s*$/i, '').trim();
            }
            if (/^open(?:\s+|$)/i.test(srcTitleText)) {
              srcOpen = true;
              srcTitleText = srcTitleText.replace(/^open(?:\s+|$)/i, '').trim();
            }
            const srcTitle = srcTitleText || meta.fallback;

            let srcHtml = '<details class="ro-source-block' + (isStack ? ' has-stack' : '') + '"' + (srcOpen ? ' open' : '') + '>';
            srcHtml += '<summary class="ro-source-head">';
            if (isStack) {
              srcHtml += '<span class="ro-source-thumbs" aria-hidden="true">';
              items.slice(0, 3).forEach(function (it) {
                srcHtml += '<img src="' + escapeHtml(it.src) + '" alt="" loading="lazy" decoding="async">';
              });
              srcHtml += '</span>';
            } else {
              srcHtml += '<span class="ro-source-badge"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg><span>PDF Officiel</span></span>';
            }
            srcHtml += '<span class="ro-source-title">' + renderInline(srcTitle) + '</span>';
            srcHtml += '<span class="ro-source-count">' + items.length + (items.length > 1 ? ' extraits' : ' extrait') + '</span>';
            srcHtml += '</summary>';
            srcHtml += '<div class="ro-source-body">';
            if (notes.length) {
              srcHtml += '<div class="ro-source-note">' + parseBlocks(notes) + '</div>';
            }
            if (isStack) {
              srcHtml += '<div class="ro-source-gallery is-stack" data-ro-stack>';
              srcHtml += '<button type="button" class="icon-btn ro-stack-arrow ro-stack-prev" data-ro-stack-prev aria-label="Image précédente" title="Image précédente"><svg class="icon ri-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7.82843 10.9999H20V12.9999H7.82843L13.1924 18.3638L11.7782 19.778L4 11.9999L11.7782 4.22168L13.1924 5.63589L7.82843 10.9999Z"/></svg></button>';
              srcHtml += '<button type="button" class="ro-stack-deck" data-ro-stack-open aria-label="Agrandir l’image : ' + escapeHtml(firstCap || 'Extrait 1') + '" title="Cliquer pour agrandir cet extrait">';
              srcHtml += '<span class="ro-stack-stage" data-ro-stack-stage>';
              items.forEach(function (it, idx) {
                const cap = it.caption || ('Extrait ' + (idx + 1));
                const capHtml = renderInline(it.caption || '');
                srcHtml += '<img class="ro-stack-card" src="' + escapeHtml(it.src) + '" alt="' + escapeHtml(cap) + '" loading="lazy" decoding="async"' +
                  ' data-ro-zoom-img="' + escapeHtml(it.src) + '" data-ro-zoom-caption="' + escapeHtml(cap) + '" data-ro-zoom-source="' + escapeHtml(srcTitle) + '"' +
                  ' data-ro-caption-html="' + escapeHtml(capHtml) + '">';
              });
              srcHtml += '</span>';
              srcHtml += '</button>';
              srcHtml += '<button type="button" class="icon-btn ro-stack-arrow ro-stack-next" data-ro-stack-next aria-label="Image suivante" title="Image suivante"><svg class="icon ri-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z"/></svg></button>';
              srcHtml += '<div class="ro-stack-caption" data-ro-stack-caption aria-live="polite" aria-atomic="true">' + renderInline(firstCap) + '</div>';
              srcHtml += '<span class="ro-stack-counter" data-ro-stack-counter>1 / ' + items.length + '</span>';
              srcHtml += '</div>';
            } else {
              srcHtml += '<div class="ro-source-gallery' + gridCls + '">';
              items.forEach(function (it, idx) {
                const cap = it.caption || ('Extrait ' + (idx + 1));
                srcHtml += '<figure class="ro-slide-card">';
                srcHtml += '<button type="button" class="ro-slide-trigger" data-ro-zoom-img="' + escapeHtml(it.src) + '" data-ro-zoom-caption="' + escapeHtml(cap) + '" data-ro-zoom-source="' + escapeHtml(srcTitle) + '" title="Cliquer pour agrandir cet extrait">';
                srcHtml += '<img src="' + escapeHtml(it.src) + '" alt="' + escapeHtml(cap) + '" loading="lazy" decoding="async">';
                srcHtml += '<span class="ro-slide-zoom-pill" aria-hidden="true">Agrandir</span>';
                srcHtml += '</button>';
                if (it.caption) {
                  srcHtml += '<figcaption class="ro-slide-caption">' + renderInline(it.caption) + '</figcaption>';
                }
                srcHtml += '</figure>';
              });
              srcHtml += '</div>';
            }
            srcHtml += '</div></details>';
            out.push(srcHtml);
            continue;
          }
        }

        if (type === 'simplex') {
          // Renders a LaTeX booktabs-style Simplex or algorithm tableau with semantic cell tags
          const tableLines = [];
          const footerLines = [];
          let seenTable = false;
          let inTable = false;
          buf.forEach(function (rawLine) {
            const tr = rawLine.trim();
            if (!seenTable && tr.indexOf('|') !== -1) {
              seenTable = true;
              inTable = true;
            }
            if (inTable && tr && tr.indexOf('|') !== -1) {
              tableLines.push(rawLine);
            } else {
              if (seenTable) inTable = false;
              if (tr) footerLines.push(rawLine);
            }
          });
          if (tableLines.length >= 2 && isTableSeparator(tableLines[1])) {
            const headers = splitTableRow(tableLines[0]);
            const aligns = splitTableRow(tableLines[1]).map(function (cell) {
              const left = cell.startsWith(':');
              const right = cell.endsWith(':');
              if (left && right) return 'center';
              if (right) return 'right';
              return 'center';
            });
            let pivotCol = -1;
            const parsedHeaders = headers.map(function (h, idx) {
              let cls = '';
              let val = h;
              if (/^\[enter\]/i.test(val)) {
                val = val.replace(/^\[enter\]/i, '').trim();
                cls = ' is-enter-col';
                pivotCol = idx;
              } else if (/^\[rhs\]/i.test(val)) {
                val = val.replace(/^\[rhs\]/i, '').trim();
                cls = ' is-rhs-col';
              } else if (/^\[ratio\]/i.test(val)) {
                val = val.replace(/^\[ratio\]/i, '').trim();
                cls = ' is-ratio-col';
              }
              return { val: val, cls: cls, align: idx === 0 ? 'left' : (aligns[idx] || 'center') };
            });

            const bodyRows = tableLines.slice(2).map(splitTableRow);
            let tbl = '<div class="ro-simplex-card">';
            tbl += '<div class="ro-simplex-head"><span class="ro-simplex-title">' + renderInline(title) + '</span></div>';
            tbl += '<div class="table-wrap ro-booktabs-wrap"><table class="ro-booktabs ro-simplex-table"><thead><tr>';
            parsedHeaders.forEach(function (h) {
              tbl += '<th class="' + h.cls.trim() + '" style="text-align:' + h.align + '">' + renderInline(h.val) + '</th>';
            });
            tbl += '</tr></thead><tbody>';
            bodyRows.forEach(function (row) {
              const firstRaw = String(row[0] || '').trim();
              const isLeaveRow = /^\[leave\]/i.test(firstRaw);
              const isObjRow = /^\[obj\]/i.test(firstRaw) || /^\$?-?Z'?\$?$|^\$?-?w\$?$/i.test(firstRaw.replace(/\$/g, '').trim());
              const rowCls = (isLeaveRow ? ' is-leave-row' : '') + (isObjRow ? ' is-obj-row' : '');
              tbl += '<tr class="' + rowCls.trim() + '">';
              for (let c = 0; c < parsedHeaders.length; c++) {
                let cellRaw = String(row[c] || '').trim();
                let cellCls = '';
                if (c === pivotCol && !isObjRow) cellCls += ' is-pivot-col';
                if (/^\[leave\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[leave\]/i, '').trim();
                  cellCls += ' is-leave-cell';
                } else if (/^\[obj\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[obj\]/i, '').trim();
                } else if (/^\[pivot\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[pivot\]/i, '').trim();
                  cellCls += ' is-pivot-cell';
                } else if (/^\[min\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[min\]/i, '').trim();
                  cellCls += ' is-min-ratio';
                } else if (/^\[opt\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[opt\]/i, '').trim();
                  cellCls += ' is-opt-cell';
                } else if (/^\[ok\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[ok\]/i, '').trim();
                  cellCls += ' is-ok-cell';
                } else if (/^\[rej\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[rej\]/i, '').trim();
                  cellCls += ' is-rej-cell';
                } else if (/^\[upd\]/i.test(cellRaw)) {
                  cellRaw = cellRaw.replace(/^\[upd\]/i, '').trim();
                  cellCls += ' is-upd-cell';
                }
                if (parsedHeaders[c].cls) cellCls += parsedHeaders[c].cls;
                const inner = cellCls.indexOf('is-pivot-cell') !== -1
                  ? '<span class="ro-pivot-badge">' + renderInline(cellRaw) + '</span>'
                  : renderInline(cellRaw);
                tbl += '<td class="' + cellCls.trim() + '" style="text-align:' + parsedHeaders[c].align + '">' + inner + '</td>';
              }
              tbl += '</tr>';
            });
            tbl += '</tbody></table></div>';
            if (footerLines.length) {
              tbl += '<div class="ro-simplex-foot">' + parseBlocks(footerLines) + '</div>';
            }
            tbl += '</div>';
            out.push(tbl);
            continue;
          }
        }

        if (type === 'ro-visual') {
          const rawVis = buf.join('\n').trim();
          const visRenderer = global.ROVisuals;
          if (visRenderer && typeof visRenderer.render === 'function') {
            try {
              const parsedVis = JSON.parse(rawVis);
              const renderedVis = visRenderer.render(parsedVis, customTitle);
              if (renderedVis) {
                out.push(renderedVis);
                continue;
              }
            } catch (_e) { /* fallback below */ }
          }
        }

        let bodyHtml;
        if (type === 'diagram') {
          const rawDiagram = buf.join('\n').replace(/^\n+|\n+$/g, '');
          const renderer = global.JavaAcademyDiagram;
          const spec = renderer && typeof renderer.parse === 'function' ? renderer.parse(rawDiagram) : null;
          const svg = spec ? renderer.render(spec) : renderStructuredDiagram(rawDiagram);
          if (svg) {
            const diagTitle = customTitle || (spec && spec.title) || 'Schéma';
            out.push(
              '<div class="diagram-block">' +
                '<div class="diagram-head">' +
                  '<span class="diagram-title">' + escapeHtml(diagTitle) + '</span>' +
                  '<button class="diagram-zoom-btn" type="button" data-diagram-zoom title="Agrandir le schéma" aria-label="Agrandir le schéma">' +
                    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>' +
                  '</button>' +
                '</div>' +
                '<div class="diagram-canvas">' + svg + '</div>' +
              '</div>'
            );
            continue;
          }
          bodyHtml = '<pre class="diagram-pre">' + escapeHtml(rawDiagram) + '</pre>';
        } else {
          bodyHtml = parseBlocks(buf);
        }
        out.push(
          '<div class="callout callout-' + escapeHtml(type) + '">' +
            '<div class="callout-title">' + escapeHtml(title) + '</div>' +
            '<div class="callout-body">' + bodyHtml + '</div>' +
          '</div>'
        );
        continue;
      }

      // --- Titres ---
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (headingMatch) {
        const level = Math.min(headingMatch[1].length + 1, 5); // # -> h2 dans un sujet
        const rawHeading = headingMatch[2].replace(/\s+#+\s*$/, '');
        const slug = rawHeading
          .replace(/\$[^$]*\$/g, ' ')
          .replace(/[*_`]/g, '')
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
          .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
        out.push('<h' + level + (slug ? ' data-heading-slug="' + escapeHtml(slug) + '"' : '') + '>' + renderInline(rawHeading) + '</h' + level + '>');
        i++;
        continue;
      }

      // --- Ligne horizontale ---
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // --- Citation ---
      if (/^>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        out.push('<blockquote>' + parseBlocks(buf) + '</blockquote>');
        continue;
      }

      // --- Tableau ---
      if (line.indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        const headers = splitTableRow(line);
        const aligns = splitTableRow(lines[i + 1]).map(function (cell) {
          const left = cell.startsWith(':');
          const right = cell.endsWith(':');
          if (left && right) return 'center';
          if (right) return 'right';
          return 'left';
        });
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() !== '' && lines[i].indexOf('|') !== -1 && !isFence(lines[i])) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        let table = '<div class="table-wrap"><table><thead><tr>';
        headers.forEach(function (h, idx) {
          table += '<th style="text-align:' + (aligns[idx] || 'left') + '">' + renderInline(h) + '</th>';
        });
        table += '</tr></thead><tbody>';
        rows.forEach(function (row) {
          table += '<tr>';
          for (let c = 0; c < headers.length; c++) {
            table += '<td style="text-align:' + (aligns[c] || 'left') + '">' + renderInline(row[c] || '') + '</td>';
          }
          table += '</tr>';
        });
        table += '</tbody></table></div>';
        out.push(table);
        continue;
      }

      // --- Listes ---
      if (LIST_RE.test(line)) {
        const items = [];
        while (i < lines.length) {
          const m = lines[i].match(LIST_RE);
          if (m) {
            items.push({
              indent: m[1].replace(/\t/g, '  ').length,
              ordered: /\d/.test(m[2]),
              text: m[3]
            });
            i++;
          } else if (items.length && lines[i].trim() !== '' && /^\s{2,}\S/.test(lines[i]) && !isBlockStart(lines, i)) {
            // Ligne de continuation indentée
            items[items.length - 1].text += ' ' + lines[i].trim();
            i++;
          } else {
            break;
          }
        }
        out.push(parseListItems(items));
        continue;
      }

      // --- Paragraphe ---
      const buf = [trimmed];
      i++;
      while (i < lines.length && !isBlockStart(lines, i)) {
        buf.push(lines[i].trim());
        i++;
      }
      out.push('<p>' + renderInline(buf.join(' ')) + '</p>');
    }

    return out.join('\n');
  }

  function render(markdown, options) {
    const lines = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n').split('\n');
    return parseBlocks(lines, options || {});
  }

  /** Version texte brut (pour la recherche, les extraits, etc.). */
  function plain(markdown) {
    return String(markdown == null ? '' : markdown)
      .replace(/```[a-zA-Z]*\n?/g, ' ')
      .replace(/:::\s*[a-zA-Z-]*/g, ' ')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/[*_>#|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Découpe le Markdown d'un sujet en « L'essentiel » (première section ##)
   * et contenu approfondi (à partir de la deuxième section ##).
   * Respecte les blocs de code clôturés et les encadrés ::: pour ne jamais
   * couper à l'intérieur d'un exemple ou d'un callout.
   */
  function splitEssential(markdown) {
    const raw = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');
    const lines = raw.split('\n');
    const h2List = [];
    let inFence = false;
    let fenceToken = '';
    let calloutDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (inFence) {
        if (new RegExp('^\\s*' + fenceToken).test(line)) {
          inFence = false;
          fenceToken = '';
        }
        continue;
      }

      const fenceMatch = line.match(/^\s*(```|~~~)/);
      if (fenceMatch) {
        inFence = true;
        fenceToken = fenceMatch[1];
        continue;
      }

      if (/^:::\s*[a-zA-Z-]+/.test(trimmed)) {
        calloutDepth++;
        continue;
      }

      if (/^:::\s*$/.test(trimmed)) {
        if (calloutDepth > 0) calloutDepth--;
        continue;
      }

      if (calloutDepth > 0) continue;

      const h2 = trimmed.match(/^##\s+(.*)$/);
      if (h2) {
        h2List.push({
          lineIndex: i,
          title: h2[1].replace(/\s+#+\s*$/, '').trim()
        });
      }
    }

    if (h2List.length < 2) {
      return {
        hasDeep: false,
        isEssentialTitled: false,
        essentialMd: raw.trim(),
        deepMd: '',
        deepHeadings: []
      };
    }

    const splitAt = h2List[1].lineIndex;
    const normFirst = h2List[0].title
      .replace(/[\u2018\u2019\u02BC]/g, "'")
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    return {
      hasDeep: true,
      isEssentialTitled: /^l'essentiel\b/.test(normFirst),
      essentialMd: lines.slice(0, splitAt).join('\n').trim(),
      deepMd: lines.slice(splitAt).join('\n').trim(),
      deepHeadings: h2List.slice(1).map(function (h) {
        return h.title.replace(/[*_`]/g, '').trim();
      })
    };
  }

  global.JavaMarkdown = {
    render: render,
    renderInline: renderInline,
    renderMath: renderMath,
    highlightJava: highlightJava,
    highlightSql: highlightSql,
    highlightMongo: highlightMongo,
    highlightUml: highlightUml,
    escapeHtml: escapeHtml,
    plain: plain,
    splitEssential: splitEssential
  };
})(typeof window !== 'undefined' ? window : globalThis);
