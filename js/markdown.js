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
    diagram: { fallback: 'Schéma' },
    enonce: { fallback: 'Énoncé officiel du TD' },
    correction: { fallback: 'Correction' }
  };

  const JAVA_KEYWORDS = 'abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|extends|final|finally|float|for|goto|if|implements|import|instanceof|int|interface|long|native|new|package|private|protected|public|return|short|static|strictfp|super|switch|synchronized|this|throw|throws|transient|try|void|volatile|while|var|record|sealed|permits|yield|true|false|null';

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
  function renderInline(text) {
    const codes = [];
    let s = String(text).replace(/`([^`]+)`/g, function (_m, c) {
      codes.push(c);
      return '\u0001' + (codes.length - 1) + '\u0001';
    });
    s = escapeHtml(s);
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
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
    return renderer.render(raw);
  }

  function codeBlockHtml(code, lang) {
    const language = String(lang || 'text').toLowerCase().trim() || 'text';
    if (language === 'diagram') {
      const svg = renderStructuredDiagram(code);
      if (svg) {
        return '<div class="diagram-block"><div class="diagram-canvas">' + svg + '</div></div>';
      }
    }
    const isJava = language === 'java' || language === 'jav';
    const isDiagram = language === 'diagram' || language === 'text' || language === 'txt' || language === 'ascii';
    const highlighted = isJava ? highlightJava(code) : escapeHtml(code);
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
  function parseBlocks(lines) {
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
        const fenceMatch = line.match(/^\s*(```|~~~)\s*([\w+-]*)/);
        const fence = fenceMatch[1];
        const lang = fenceMatch[2] || 'text';
        const buf = [];
        i++;
        while (i < lines.length && !new RegExp('^\\s*' + fence).test(lines[i])) {
          buf.push(lines[i]);
          i++;
        }
        i++; // fermeture
        out.push(codeBlockHtml(buf.join('\n'), lang));
        continue;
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
          const svg = renderStructuredDiagram(rawDiagram);
          bodyHtml = svg
            ? '<div class="diagram-canvas">' + svg + '</div>'
            : '<pre class="diagram-pre">' + escapeHtml(rawDiagram) + '</pre>';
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

  function render(markdown) {
    const lines = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n').split('\n');
    return parseBlocks(lines);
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
    escapeHtml: escapeHtml,
    plain: plain,
    splitEssential: splitEssential
  };
})(typeof window !== 'undefined' ? window : globalThis);
