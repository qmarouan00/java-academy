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
    correction: { fallback: 'Correction' }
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

  function renderInline(text) {
    const codes = [];
    let s = String(text).replace(/`([^`]+)`/g, function (_m, c) {
      codes.push(c);
      return '\u0001' + (codes.length - 1) + '\u0001';
    });
    s = escapeHtml(s);
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\[([^\]]+)\]\(([a-z0-9-]+\.html(?:#[a-z0-9-]+)?)\)/g, '<a href="$2">$1</a>');
    // Gras : autorise les asters simples imbriqués (ex. **WORA (*Write Once*)**).
    s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>');
    // Italique : bornes élargies pour fonctionner à l'intérieur d'un <strong>.
    s = s.replace(/(^|[\s(«"'>*])\*(?=\S)([^*\n]+?)\*(?=$|[\s).,;:!?»"<])/g, '$1<em>$2</em>');
    s = s.replace(/==([^=]+)==/g, '<mark>$1</mark>');
    s = s.replace(/\u0001(\d+)\u0001/g, function (_m, i) {
      return '<code>' + escapeHtml(codes[Number(i)]) + '</code>';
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
    if (/^:::\s*\w+/.test(trimmed)) return true;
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

      // --- Callout :::type Titre ... ::: ---
      const calloutMatch = trimmed.match(/^:::\s*([a-zA-Z-]+)(?:\s+(.*))?$/);
      if (calloutMatch) {
        const type = calloutMatch[1].toLowerCase();
        const customTitle = (calloutMatch[2] || '').trim();
        const buf = [];
        i++;
        while (i < lines.length && !/^:::\s*$/.test(lines[i].trim())) {
          buf.push(lines[i]);
          i++;
        }
        i++; // fermeture :::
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
        out.push('<h' + level + '>' + renderInline(headingMatch[2].replace(/\s+#+\s*$/, '')) + '</h' + level + '>');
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
    let inCallout = false;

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

      if (inCallout) {
        if (/^:::\s*$/.test(trimmed)) inCallout = false;
        continue;
      }

      if (/^:::\s*[a-zA-Z-]+/.test(trimmed)) {
        inCallout = true;
        continue;
      }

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
    highlightJava: highlightJava,
    highlightSql: highlightSql,
    highlightMongo: highlightMongo,
    highlightUml: highlightUml,
    escapeHtml: escapeHtml,
    plain: plain,
    splitEssential: splitEssential
  };
})(typeof window !== 'undefined' ? window : globalThis);
