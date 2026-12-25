/* ==========================================================================
   Java Academy — Lightweight Zero-Dependency SVG Diagram Renderer
   Supports:
     1. Flow / Graph diagrams (dir: LR | TB) with nodes, subtitles, bullet
        lists, semantic tones, directed / bidirectional / dashed edges,
        arrowhead markers, and non-colliding edge label pills.
     2. Nested container diagrams (type: nested) for layered architectures
        such as JDK ⊃ JRE ⊃ JVM.
     3. Hierarchy / Tree diagrams (type: tree) for project layouts, packages,
        Swing component trees, and JavaFX Scene Graphs.

   Input formats:
     - Minimal human-readable DSL (text)
     - Plain JSON string or JS spec object

   Output:
     - Standalone inline <svg> with explicit viewBox, intrinsic width/height,
       and responsive `max-width: 100%; height: auto;` (never clips).
     - Styled purely with CSS custom properties so all 20 light/dark themes
       in Java Academy blend seamlessly.
   ========================================================================== */
(function (global) {
  'use strict';

  let instanceCounter = 0;
  // Échelle minimale : en dessous, le texte devient illisible -> le canevas défile horizontalement.
  const MIN_SCALE = 0.82;

  const TONES = {
    default: true,
    accent: true,
    green: true,
    amber: true,
    red: true,
    muted: true
  };

  function escapeXml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /**
   * Estimate rendered text width in px (without DOM dependency, works in
   * browser and Node). Slightly conservative so text never clips inside boxes.
   */
  function measureText(text, fontSize, isMono, isBold) {
    const str = String(text || '');
    if (!str) return 0;
    if (isMono) {
      return Math.ceil(str.length * (fontSize * 0.635));
    }
    let units = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charAt(i);
      if ('ilI1.,:;\'!|()[] '.indexOf(ch) !== -1) {
        units += 0.36;
      } else if ('mwMW@#%&QGO'.indexOf(ch) !== -1) {
        units += 0.78;
      } else if (ch >= 'A' && ch <= 'Z') {
        units += 0.66;
      } else if (ch.charCodeAt(0) > 127) {
        units += 0.62;
      } else {
        units += 0.54;
      }
    }
    const weightFactor = isBold ? 1.06 : 1.0;
    return Math.ceil(units * fontSize * weightFactor);
  }

  function normalizeTone(tone) {
    const t = String(tone || 'default').toLowerCase().trim();
    return TONES[t] ? t : 'default';
  }

  /* ------------------------------------------------------------------------
     1. DSL & JSON Parser
     ------------------------------------------------------------------------ */

  /**
   * Detect whether a text block is structured diagram DSL/JSON vs legacy ASCII.
   */
  function isStructuredSpec(source) {
    if (source && typeof source === 'object') return true;
    const raw = String(source || '').trim();
    if (!raw) return false;
    if (raw.charAt(0) === '{') {
      try {
        const parsed = JSON.parse(raw);
        return Boolean(parsed && typeof parsed === 'object' && (parsed.nodes || parsed.root || parsed.items || parsed.boxes));
      } catch (_e) {
        return false;
      }
    }
    return /^(?:dir|direction|type)\s*:/m.test(raw) || /^node\s+[A-Za-z_][\w-]*/m.test(raw);
  }

  function parseQuotedOrRaw(str) {
    const s = String(str || '').trim();
    if ((s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') ||
        (s.charAt(0) === '\'' && s.charAt(s.length - 1) === '\'')) {
      return s.slice(1, -1);
    }
    return s;
  }

  /**
   * Parse nested-box DSL (`type: nested`).
   * Syntax:
   *   type: nested
   *   box jdk "JDK" [accent]
   *     sub: Outils : javac, java, jar
   *     box jre "JRE" [green]
   *       sub: Bibliothèques standard
   */
  function parseNestedDsl(lines, meta) {
    const roots = [];
    const stack = []; // { indent, node }

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      if (!raw.trim() || /^\s*#/.test(raw)) continue;
      if (/^\s*(?:type|title|caption)\s*:/i.test(raw)) continue;

      const indent = raw.match(/^(\s*)/)[1].replace(/\t/g, '  ').length;
      const trimmed = raw.trim();

      const boxMatch = trimmed.match(/^box\s+(?:([A-Za-z_][\w-]*)\s+)?"([^"]+)"(?:\s*\[(\w+)\])?$/);
      if (boxMatch) {
        const node = {
          id: boxMatch[1] || ('b' + i),
          label: boxMatch[2],
          sub: [],
          items: [],
          tone: normalizeTone(boxMatch[3]),
          children: []
        };
        while (stack.length && indent <= stack[stack.length - 1].indent) {
          stack.pop();
        }
        if (stack.length) {
          stack[stack.length - 1].node.children.push(node);
        } else {
          roots.push(node);
        }
        stack.push({ indent: indent, node: node });
        continue;
      }

      if (stack.length) {
        const current = stack[stack.length - 1].node;
        const subMatch = trimmed.match(/^sub\s*:\s*(.+)$/i);
        if (subMatch) {
          current.sub.push(subMatch[1].trim());
          continue;
        }
        const toneMatch = trimmed.match(/^tone\s*:\s*(\w+)$/i);
        if (toneMatch) {
          current.tone = normalizeTone(toneMatch[1]);
          continue;
        }
        const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
        if (bulletMatch) {
          current.items.push(bulletMatch[1].trim());
          continue;
        }
      }
    }

    return {
      type: 'nested',
      title: meta.title || '',
      caption: meta.caption || '',
      boxes: roots
    };
  }

  /**
   * Parse tree DSL (`type: tree`).
   * Syntax:
   *   type: tree
   *   - gestion-universitaire/ [accent]
   *     - pom.xml :: configuration Maven
   *     - src/
   *       - main/
   */
  function parseTreeDsl(lines, meta) {
    const roots = [];
    const stack = []; // { indent, node }

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      if (!raw.trim() || /^\s*#/.test(raw)) continue;
      if (/^\s*(?:type|title|caption)\s*:/i.test(raw)) continue;

      const indent = raw.match(/^(\s*)/)[1].replace(/\t/g, '  ').length;
      const trimmed = raw.trim();
      const itemMatch = trimmed.match(/^[-*]\s+(.+)$/);
      if (!itemMatch) continue;

      let body = itemMatch[1].trim();
      let note = '';
      const noteIdx = body.indexOf('::');
      if (noteIdx !== -1) {
        note = body.slice(noteIdx + 2).trim();
        body = body.slice(0, noteIdx).trim();
      }
      let tone = 'default';
      const toneMatch = body.match(/\s*\[(\w+)\]$/);
      if (toneMatch) {
        tone = normalizeTone(toneMatch[1]);
        body = body.slice(0, toneMatch.index).trim();
      }

      const node = {
        label: body,
        note: note,
        tone: tone,
        children: []
      };

      while (stack.length && indent <= stack[stack.length - 1].indent) {
        stack.pop();
      }
      if (stack.length) {
        stack[stack.length - 1].node.children.push(node);
      } else {
        roots.push(node);
      }
      stack.push({ indent: indent, node: node });
    }

    return {
      type: 'tree',
      title: meta.title || '',
      caption: meta.caption || '',
      items: roots
    };
  }

  /**
   * Parse flow/graph DSL (default: `dir: LR` or `dir: TB`).
   * Syntax:
   *   dir: LR
   *   node id "Label" [tone]
   *     sub: Subtitle line
   *     note: External side note
   *     pos: col,row
   *     tone: accent
   *     - Bullet item 1
   *     - Bullet item 2
   *
   *   a -> b : Edge label
   *   a <-> b : Forward label | Reverse label
   *   a -.-> b : Dashed edge label
   */
  function parseFlowDsl(lines, meta) {
    const nodes = [];
    const nodeMap = Object.create(null);
    const edges = [];
    let currentNode = null;

    function ensureNode(id) {
      if (!nodeMap[id]) {
        const n = {
          id: id,
          label: id,
          sub: [],
          items: [],
          note: '',
          tone: 'default',
          pos: null
        };
        nodeMap[id] = n;
        nodes.push(n);
      }
      return nodeMap[id];
    }

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();
      if (!trimmed || trimmed.charAt(0) === '#') continue;

      const isIndented = /^\s+/.test(raw);

      // Header metadata
      if (!isIndented) {
        const headerMatch = trimmed.match(/^(dir|direction|type|title|caption)\s*:\s*(.+)$/i);
        if (headerMatch) {
          const k = headerMatch[1].toLowerCase();
          const v = headerMatch[2].trim();
          if (k === 'dir' || k === 'direction') meta.dir = v.toUpperCase() === 'TB' ? 'TB' : 'LR';
          else if (k === 'title') meta.title = v;
          else if (k === 'caption') meta.caption = v;
          currentNode = null;
          continue;
        }
      }

      // Node declaration: node id "Label" [tone] (| optional inline sub)
      const nodeMatch = trimmed.match(/^node\s+([A-Za-z_][\w-]*)\s+(.+)$/);
      if (nodeMatch && !isIndented) {
        const id = nodeMatch[1];
        let rest = nodeMatch[2].trim();
        let tone = 'default';
        let label = '';
        let inlineSub = '';

        const quoted = rest.match(/^"([^"]+)"(.*)$/);
        if (quoted) {
          label = quoted[1];
          rest = quoted[2].trim();
        } else {
          const pipeIdx = rest.indexOf('|');
          if (pipeIdx !== -1) {
            label = rest.slice(0, pipeIdx).trim();
            rest = rest.slice(pipeIdx).trim();
          } else {
            const bracketIdx = rest.indexOf('[');
            if (bracketIdx !== -1) {
              label = rest.slice(0, bracketIdx).trim();
              rest = rest.slice(bracketIdx).trim();
            } else {
              label = rest;
              rest = '';
            }
          }
        }

        const toneMatch = rest.match(/\[(\w+)\]/);
        if (toneMatch) {
          tone = normalizeTone(toneMatch[1]);
          rest = rest.replace(toneMatch[0], '').trim();
        }

        if (rest.charAt(0) === '|') {
          inlineSub = rest.slice(1).trim();
        }

        const n = ensureNode(id);
        n.label = label;
        n.tone = tone;
        if (inlineSub) n.sub.push(inlineSub);
        currentNode = n;
        continue;
      }

      // Indented node properties
      if (isIndented && currentNode) {
        const subMatch = trimmed.match(/^sub\s*:\s*(.+)$/i);
        if (subMatch) {
          currentNode.sub.push(subMatch[1].trim());
          continue;
        }
        const noteMatch = trimmed.match(/^note\s*:\s*(.+)$/i);
        if (noteMatch) {
          currentNode.note = noteMatch[1].trim();
          continue;
        }
        const toneMatch = trimmed.match(/^tone\s*:\s*(\w+)$/i);
        if (toneMatch) {
          currentNode.tone = normalizeTone(toneMatch[1]);
          continue;
        }
        const posMatch = trimmed.match(/^pos\s*:\s*(\d+)\s*,\s*(\d+)$/i);
        if (posMatch) {
          currentNode.pos = { col: Number(posMatch[1]), row: Number(posMatch[2]) };
          continue;
        }
        const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
        if (bulletMatch) {
          currentNode.items.push(bulletMatch[1].trim());
          continue;
        }
      }

      // Edge declaration: a -> b : label | a <-> b : fwd | rev | a -.-> b : label
      const edgeMatch = trimmed.match(/^([A-Za-z_][\w-]*)\s*(<->|<-\.->|-\.->|->|--)\s*([A-Za-z_][\w-]*)(?:\s*:\s*(.+))?$/);
      if (edgeMatch) {
        currentNode = null;
        const fromId = edgeMatch[1];
        const op = edgeMatch[2];
        const toId = edgeMatch[3];
        const rawLabel = (edgeMatch[4] || '').trim();

        ensureNode(fromId);
        ensureNode(toId);

        const bidirectional = op === '<->' || op === '<-.->';
        const dashed = op === '-.->' || op === '<-.->';
        const undirected = op === '--';

        let label = rawLabel;
        let reverseLabel = '';
        if (bidirectional && rawLabel.indexOf('|') !== -1) {
          const parts = rawLabel.split('|');
          label = parts[0].trim();
          reverseLabel = parts.slice(1).join('|').trim();
        }

        edges.push({
          from: fromId,
          to: toId,
          label: label,
          reverseLabel: reverseLabel,
          bidirectional: bidirectional,
          dashed: dashed,
          undirected: undirected
        });
        continue;
      }
    }

    return {
      type: 'flow',
      dir: meta.dir || 'LR',
      title: meta.title || '',
      caption: meta.caption || '',
      nodes: nodes,
      edges: edges
    };
  }

  /**
   * Parse either a JS object, JSON string, or DSL string into a normalized spec.
   */
  function parseSpec(source) {
    if (source && typeof source === 'object') {
      return normalizeObjectSpec(source);
    }
    const raw = String(source || '').replace(/\r\n?/g, '\n').trim();
    if (!raw) return null;

    if (raw.charAt(0) === '{') {
      try {
        return normalizeObjectSpec(JSON.parse(raw));
      } catch (_e) {
        return null;
      }
    }

    const lines = raw.split('\n');
    const meta = { type: 'flow', dir: 'LR', title: '', caption: '' };
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].trim().match(/^(type|dir|direction|title|caption)\s*:\s*(.+)$/i);
      if (!m) {
        if (lines[i].trim() && lines[i].trim().charAt(0) !== '#') break;
        continue;
      }
      const k = m[1].toLowerCase();
      const v = m[2].trim();
      if (k === 'type') meta.type = v.toLowerCase();
      else if (k === 'dir' || k === 'direction') meta.dir = v.toUpperCase() === 'TB' ? 'TB' : 'LR';
      else if (k === 'title') meta.title = parseQuotedOrRaw(v);
      else if (k === 'caption') meta.caption = parseQuotedOrRaw(v);
    }

    if (meta.type === 'nested') return parseNestedDsl(lines, meta);
    if (meta.type === 'tree') return parseTreeDsl(lines, meta);
    return parseFlowDsl(lines, meta);
  }

  function normalizeObjectSpec(obj) {
    const type = String(obj.type || 'flow').toLowerCase();
    if (type === 'nested') {
      return {
        type: 'nested',
        title: obj.title || '',
        caption: obj.caption || '',
        boxes: Array.isArray(obj.boxes) ? obj.boxes : (obj.root ? [obj.root] : [])
      };
    }
    if (type === 'tree') {
      return {
        type: 'tree',
        title: obj.title || '',
        caption: obj.caption || '',
        items: Array.isArray(obj.items) ? obj.items : (obj.root ? [obj.root] : [])
      };
    }
    const nodes = (obj.nodes || []).map(function (n) {
      return {
        id: String(n.id),
        label: String(n.label || n.id),
        sub: Array.isArray(n.sub) ? n.sub : (n.sub ? [String(n.sub)] : []),
        items: Array.isArray(n.items) ? n.items.map(String) : [],
        note: n.note ? String(n.note) : '',
        tone: normalizeTone(n.tone),
        pos: n.pos || null
      };
    });
    const edges = (obj.edges || []).map(function (e) {
      return {
        from: String(e.from),
        to: String(e.to),
        label: e.label ? String(e.label) : '',
        reverseLabel: e.reverseLabel ? String(e.reverseLabel) : '',
        bidirectional: Boolean(e.bidirectional),
        dashed: Boolean(e.dashed),
        undirected: Boolean(e.undirected)
      };
    });
    return {
      type: 'flow',
      dir: String(obj.dir || obj.direction || 'LR').toUpperCase() === 'TB' ? 'TB' : 'LR',
      title: obj.title || '',
      caption: obj.caption || '',
      nodes: nodes,
      edges: edges
    };
  }

  /* ------------------------------------------------------------------------
     2. Shared SVG Helpers
     ------------------------------------------------------------------------ */

  function makeDefs(uid) {
    return (
      '<defs>' +
        '<marker id="' + uid + '-arrow" viewBox="0 0 10 8" refX="8.5" refY="4" markerWidth="7.5" markerHeight="6.5" orient="auto-start-reverse">' +
          '<path d="M 0.5 0.8 L 8.8 4 L 0.5 7.2 z" class="dg-arrow-head"/>' +
        '</marker>' +
        '<marker id="' + uid + '-arrow-accent" viewBox="0 0 10 8" refX="8.5" refY="4" markerWidth="7.5" markerHeight="6.5" orient="auto-start-reverse">' +
          '<path d="M 0.5 0.8 L 8.8 4 L 0.5 7.2 z" class="dg-arrow-head dg-arrow-accent"/>' +
        '</marker>' +
      '</defs>'
    );
  }

  function renderPill(cx, cy, text, bounds) {
    const label = String(text || '').trim();
    if (!label) return '';
    const fontSize = 11;
    const textW = measureText(label, fontSize, true, false);
    const padX = 8;
    const w = Math.max(24, textW + padX * 2);
    const h = 20;
    const x = Math.round(cx - w / 2);
    const y = Math.round(cy - h / 2);

    if (bounds) {
      bounds.expand(x, y, x + w, y + h);
    }

    return (
      '<g class="dg-pill">' +
        '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" class="dg-pill-bg"/>' +
        '<text x="' + Math.round(cx) + '" y="' + Math.round(cy + 3.5) + '" text-anchor="middle" class="dg-pill-text">' +
          escapeXml(label) +
        '</text>' +
      '</g>'
    );
  }

  function createBounds() {
    return {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
      expand: function (x1, y1, x2, y2) {
        if (x1 < this.minX) this.minX = x1;
        if (y1 < this.minY) this.minY = y1;
        if (x2 > this.maxX) this.maxX = x2;
        if (y2 > this.maxY) this.maxY = y2;
      }
    };
  }

  function wrapSvg(innerHtml, bounds, pad, ariaLabel) {
    if (!isFinite(bounds.minX)) {
      return '';
    }
    const vx = Math.floor(bounds.minX - pad);
    const vy = Math.floor(bounds.minY - pad);
    const vw = Math.ceil((bounds.maxX - bounds.minX) + pad * 2);
    const vh = Math.ceil((bounds.maxY - bounds.minY) + pad * 2);
    const labelAttr = ariaLabel ? ' aria-label="' + escapeXml(ariaLabel) + '"' : '';

    return (
      '<svg class="diagram-svg" xmlns="http://www.w3.org/2000/svg" role="img"' + labelAttr +
      ' viewBox="' + vx + ' ' + vy + ' ' + vw + ' ' + vh + '"' +
      ' width="' + vw + '" height="' + vh + '"' +
      ' style="max-width: 100%; height: auto; min-width: ' + Math.round(vw * MIN_SCALE) + 'px;">' +
        innerHtml +
      '</svg>'
    );
  }

  /* ------------------------------------------------------------------------
     3. Flow / Graph Renderer (LR & TB)
     ------------------------------------------------------------------------ */

  function sizeFlowNode(node) {
    const padX = 16; // 32px total horizontal padding
    const padY = 12;
    const titleSize = 13.5;
    const subSize = 11.5;
    const itemSize = 12;

    let maxW = measureText(node.label, titleSize, false, true);
    for (let i = 0; i < node.sub.length; i++) {
      const w = measureText(node.sub[i], subSize, true, false);
      if (w > maxW) maxW = w;
    }
    for (let i = 0; i < node.items.length; i++) {
      const w = measureText(node.items[i], itemSize, true, false) + 16; // bullet + gap
      if (w > maxW) maxW = w;
    }

    const width = Math.max(120, Math.ceil(maxW + padX * 2));

    let height = padY * 2 + 18; // title
    if (node.sub.length) {
      height += 4 + node.sub.length * 16;
    }
    if (node.items.length) {
      height += 12 + node.items.length * 20; // divider + bullets
    }

    return { w: width, h: Math.ceil(height) };
  }

  function layoutFlow(spec) {
    const nodes = spec.nodes;
    const edges = spec.edges;
    const isLR = spec.dir !== 'TB';

    const byId = Object.create(null);
    nodes.forEach(function (n, idx) {
      const dim = sizeFlowNode(n);
      byId[n.id] = {
        node: n,
        index: idx,
        w: dim.w,
        h: dim.h,
        layer: 0,
        order: 0,
        x: 0,
        y: 0,
        noteW: n.note ? measureText(n.note, 11.5, true, false) : 0
      };
    });

    // Check if explicit grid positions were supplied on all nodes
    const hasExplicitPos = nodes.length > 0 && nodes.every(function (n) { return Boolean(n.pos); });

    // Detect back-edges so cycles never cause infinite loops
    const backEdges = Object.create(null);
    const state = Object.create(null); // 0=unvisited, 1=visiting, 2=done
    const outgoing = Object.create(null);
    const inDeg = Object.create(null);
    nodes.forEach(function (n) {
      outgoing[n.id] = [];
      inDeg[n.id] = 0;
    });
    edges.forEach(function (e, idx) {
      outgoing[e.from].push({ to: e.to, idx: idx });
      inDeg[e.to]++;
    });

    function dfs(id) {
      state[id] = 1;
      const list = outgoing[id];
      for (let i = 0; i < list.length; i++) {
        const next = list[i];
        if (state[next.to] === 1) {
          backEdges[next.idx] = true;
        } else if (!state[next.to]) {
          dfs(next.to);
        }
      }
      state[id] = 2;
    }

    // Start DFS from root nodes first, then any remaining cycle components
    nodes.forEach(function (n) {
      if (inDeg[n.id] === 0 && !state[n.id]) dfs(n.id);
    });
    nodes.forEach(function (n) {
      if (!state[n.id]) dfs(n.id);
    });

    if (hasExplicitPos) {
      nodes.forEach(function (n) {
        const info = byId[n.id];
        info.layer = isLR ? n.pos.col : n.pos.row;
        info.order = isLR ? n.pos.row : n.pos.col;
      });
    } else {
      // Longest-path DAG layering (relaxation over non-back-edges)
      for (let pass = 0; pass < nodes.length; pass++) {
        let changed = false;
        edges.forEach(function (e, idx) {
          if (backEdges[idx]) return;
          const u = byId[e.from];
          const v = byId[e.to];
          if (v.layer < u.layer + 1) {
            v.layer = u.layer + 1;
            changed = true;
          }
        });
        if (!changed) break;
      }
      // Allow individual node pos overrides if any
      nodes.forEach(function (n) {
        if (n.pos) {
          byId[n.id].layer = isLR ? n.pos.col : n.pos.row;
        }
      });
    }

    // Group nodes by layer
    const layers = [];
    nodes.forEach(function (n) {
      const info = byId[n.id];
      while (layers.length <= info.layer) layers.push([]);
      layers[info.layer].push(info);
    });

    if (hasExplicitPos) {
      layers.forEach(function (col) {
        col.sort(function (a, b) { return a.order - b.order; });
      });
    }

    // Compute dynamic gaps between consecutive layers so edge label pills fit comfortably
    const layerGaps = [];
    for (let l = 0; l < layers.length - 1; l++) {
      let maxLabelW = 0;
      let hasAnyLabel = false;
      edges.forEach(function (e, idx) {
        if (backEdges[idx]) return;
        const u = byId[e.from];
        const v = byId[e.to];
        if (u.layer === l && v.layer === l + 1) {
          if (e.label) {
            hasAnyLabel = true;
            maxLabelW = Math.max(maxLabelW, measureText(e.label, 11, true, false) + 20);
          }
          if (e.reverseLabel) {
            hasAnyLabel = true;
            maxLabelW = Math.max(maxLabelW, measureText(e.reverseLabel, 11, true, false) + 20);
          }
        }
      });
      if (isLR) {
        layerGaps.push(Math.max(56, hasAnyLabel ? maxLabelW + 40 : 56));
      } else {
        layerGaps.push(hasAnyLabel ? 58 : 44);
      }
    }

    // Sibling spacing inside a layer
    const siblingGap = isLR ? 24 : 28;

    // Measure each layer's primary size (width for LR, height for TB) and cross size
    const layerMainSizes = layers.map(function (group) {
      let maxMain = 0;
      group.forEach(function (info) {
        const size = isLR ? info.w : info.h;
        if (size > maxMain) maxMain = size;
      });
      return maxMain;
    });

    const layerCrossSizes = layers.map(function (group) {
      if (!group.length) return 0;
      let total = 0;
      group.forEach(function (info, idx) {
        total += isLR ? info.h : info.w;
        if (idx > 0) total += siblingGap;
      });
      return total;
    });

    const maxCross = layerCrossSizes.reduce(function (m, v) { return Math.max(m, v); }, 0);

    // Position nodes (centered along cross axis)
    let cursorMain = 0;
    layers.forEach(function (group, l) {
      const crossTotal = layerCrossSizes[l];
      let cursorCross = Math.round((maxCross - crossTotal) / 2);

      group.forEach(function (info) {
        if (isLR) {
          // Center narrower boxes inside their column
          info.x = cursorMain + Math.round((layerMainSizes[l] - info.w) / 2);
          info.y = cursorCross;
          cursorCross += info.h + siblingGap;
        } else {
          info.x = cursorCross;
          info.y = cursorMain + Math.round((layerMainSizes[l] - info.h) / 2);
          cursorCross += info.w + siblingGap;
        }
      });

      cursorMain += layerMainSizes[l] + (layerGaps[l] || 0);
    });

    // If explicit pos has aligned grid rows/cols, align cross coordinates by grid track
    if (hasExplicitPos) {
      const trackSizes = Object.create(null);
      nodes.forEach(function (n) {
        const info = byId[n.id];
        const track = isLR ? n.pos.row : n.pos.col;
        const size = isLR ? info.h : info.w;
        if (!trackSizes[track] || size > trackSizes[track]) {
          trackSizes[track] = size;
        }
      });
      const trackKeys = Object.keys(trackSizes).map(Number).sort(function (a, b) { return a - b; });
      const trackOffsets = Object.create(null);
      let cursor = 0;
      trackKeys.forEach(function (tk) {
        trackOffsets[tk] = cursor;
        cursor += trackSizes[tk] + (isLR ? 34 : 36);
      });
      nodes.forEach(function (n) {
        const info = byId[n.id];
        const track = isLR ? n.pos.row : n.pos.col;
        const off = trackOffsets[track];
        const sz = trackSizes[track];
        if (isLR) {
          info.y = off + Math.round((sz - info.h) / 2);
        } else {
          info.x = off + Math.round((sz - info.w) / 2);
        }
      });
    }

    return { byId: byId, layers: layers, backEdges: backEdges, isLR: isLR };
  }

  function renderFlowNode(info, bounds) {
    const n = info.node;
    const x = info.x;
    const y = info.y;
    const w = info.w;
    const h = info.h;

    bounds.expand(x, y, x + w, y + h);

    let svg = '<g class="dg-node dg-tone-' + n.tone + '">';
    svg += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" class="dg-box"/>';

    const cx = Math.round(x + w / 2);
    let ty = y + 25;

    // Title
    svg += '<text x="' + cx + '" y="' + ty + '" text-anchor="middle" class="dg-title">' + escapeXml(n.label) + '</text>';

    // Subtitles
    if (n.sub.length) {
      ty += 4;
      for (let i = 0; i < n.sub.length; i++) {
        ty += 16;
        svg += '<text x="' + cx + '" y="' + ty + '" text-anchor="middle" class="dg-sub">' + escapeXml(n.sub[i]) + '</text>';
      }
    }

    // Bullet items inside node
    if (n.items.length) {
      const sepY = ty + 9;
      svg += '<line x1="' + (x + 12) + '" y1="' + sepY + '" x2="' + (x + w - 12) + '" y2="' + sepY + '" class="dg-divider"/>';
      let iy = sepY + 17;
      for (let i = 0; i < n.items.length; i++) {
        svg += '<circle cx="' + (x + 18) + '" cy="' + (iy - 4) + '" r="2.2" class="dg-bullet-dot"/>';
        svg += '<text x="' + (x + 26) + '" y="' + iy + '" text-anchor="start" class="dg-item">' + escapeXml(n.items[i]) + '</text>';
        iy += 20;
      }
    }

    // Optional external side note (placed cleanly to the right of the node)
    if (n.note) {
      const nx = x + w + 14;
      const ny = Math.round(y + h / 2 + 4);
      svg += '<text x="' + nx + '" y="' + ny + '" text-anchor="start" class="dg-note">' + escapeXml(n.note) + '</text>';
      bounds.expand(nx, ny - 12, nx + info.noteW + 4, ny + 4);
    }

    svg += '</g>';
    return svg;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function renderFlowEdge(e, idx, layout, uid, bounds, allNodes) {
    const u = layout.byId[e.from];
    const v = layout.byId[e.to];
    const isLR = layout.isLR;
    const isBack = Boolean(layout.backEdges[idx]);

    const dashAttr = e.dashed ? ' stroke-dasharray="5 4"' : '';
    const arrowUrl = 'url(#' + uid + '-arrow)';

    // Helper to draw one cubic curve + optional pill
    function drawSegment(x1, y1, cx1, cy1, cx2, cy2, x2, y2, startArrow, endArrow, labelText) {
      const mStart = startArrow ? ' marker-start="' + arrowUrl + '"' : '';
      const mEnd = endArrow ? ' marker-end="' + arrowUrl + '"' : '';
      const d = 'M ' + Math.round(x1) + ' ' + Math.round(y1) +
        ' C ' + Math.round(cx1) + ' ' + Math.round(cy1) +
        ', ' + Math.round(cx2) + ' ' + Math.round(cy2) +
        ', ' + Math.round(x2) + ' ' + Math.round(y2);

      bounds.expand(Math.min(x1, x2, cx1, cx2), Math.min(y1, y2, cy1, cy2),
                    Math.max(x1, x2, cx1, cx2), Math.max(y1, y2, cy1, cy2));

      let out = '<path d="' + d + '" class="dg-edge"' + dashAttr + mStart + mEnd + '/>';
      if (labelText) {
        // Point at t = 0.5 on cubic Bézier
        const mx = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
        const my = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
        out += renderPill(mx, my, labelText, bounds);
      }
      return out;
    }

    // Same-layer edge (vertical in LR, horizontal in TB)
    if (u.layer === v.layer) {
      if (isLR) {
        const down = v.y > u.y;
        const x = Math.round(u.x + u.w / 2);
        const y1 = down ? u.y + u.h : u.y;
        const y2 = down ? v.y : v.y + v.h;
        const midY = (y1 + y2) / 2;
        return drawSegment(x, y1, x, midY, x, midY, x, y2, e.bidirectional, !e.undirected, e.label);
      } else {
        const right = v.x > u.x;
        const y = Math.round(u.y + u.h / 2);
        const x1 = right ? u.x + u.w : u.x;
        const x2 = right ? v.x : v.x + v.w;
        const midX = (x1 + x2) / 2;
        return drawSegment(x1, y, midX, y, midX, y, x2, y, e.bidirectional, !e.undirected, e.label);
      }
    }

    // Back-edge (cycle or right-to-left / bottom-to-top edge)
    if (isBack || v.layer < u.layer) {
      if (isLR) {
        // Adjacent right-to-left on the same horizontal band -> direct clean arrow
        const sameBand = Math.abs((u.y + u.h / 2) - (v.y + v.h / 2)) < Math.max(u.h, v.h) * 0.75;
        if (sameBand && u.layer === v.layer + 1 && u.x > v.x + v.w) {
          const x1 = u.x;
          const x2 = v.x + v.w;
          const y1 = u.y + u.h / 2;
          const y2 = v.y + v.h / 2;
          const dx = Math.max(18, (x1 - x2) * 0.45);
          return drawSegment(x1, y1, x1 - dx, y1, x2 + dx, y2, x2, y2, e.bidirectional, !e.undirected, e.label);
        }
        // Otherwise route cleanly below all nodes
        let maxBottom = 0;
        allNodes.forEach(function (n) {
          if (n.y + n.h > maxBottom) maxBottom = n.y + n.h;
        });
        const arcY = maxBottom + 36;
        const x1 = u.x + u.w / 2;
        const y1 = u.y + u.h;
        const x2 = v.x + v.w / 2;
        const y2 = v.y + v.h;
        return drawSegment(x1, y1, x1, arcY, x2, arcY, x2, y2, e.bidirectional, !e.undirected, e.label);
      } else {
        // Adjacent bottom-to-top in different columns (e.g., MVC diamond cycle) -> smooth L-curve
        if (u.layer === v.layer + 1 && Math.abs((u.x + u.w / 2) - (v.x + v.w / 2)) > 40) {
          const goingRight = (v.x + v.w / 2) > (u.x + u.w / 2);
          const x1 = goingRight ? u.x + u.w : u.x;
          const y1 = u.y + u.h / 2;
          const x2 = v.x + v.w / 2;
          const y2 = v.y + v.h;
          return drawSegment(x1, y1, x2, y1, x2, y1, x2, y2, e.bidirectional, !e.undirected, e.label);
        }
        // Adjacent bottom-to-top going upward from side node into top node
        if (u.layer === v.layer + 1 && u.y > v.y + v.h) {
          const x1 = u.x + u.w / 2;
          const y1 = u.y;
          const x2 = v.x + v.w / 2;
          const y2 = v.y + v.h;
          const dy = Math.max(18, (y1 - y2) * 0.48);
          return drawSegment(x1, y1, x1, y1 - dy, x2, y2 + dy, x2, y2, e.bidirectional, !e.undirected, e.label);
        }
        // General vertical back-edge: route along the outer margin
        const goRight = (u.x + u.w / 2) >= (v.x + v.w / 2);
        if (goRight) {
          const x1 = u.x + u.w;
          const y1 = u.y + u.h / 2;
          const x2 = v.x + v.w;
          const y2 = v.y + v.h / 2;
          const bulge = Math.max(x1, x2) + 46;
          return drawSegment(x1, y1, bulge, y1, bulge, y2, x2, y2, e.bidirectional, !e.undirected, e.label);
        } else {
          const x1 = u.x;
          const y1 = u.y + u.h / 2;
          const x2 = v.x;
          const y2 = v.y + v.h / 2;
          const bulge = Math.min(x1, x2) - 46;
          return drawSegment(x1, y1, bulge, y1, bulge, y2, x2, y2, e.bidirectional, !e.undirected, e.label);
        }
      }
    }

    // Forward edge
    if (isLR) {
      const x1 = u.x + u.w;
      const x2 = v.x;
      const uMidY = u.y + u.h / 2;
      // Align entry y on target box to source's vertical center (clamped inside target)
      const targetY = clamp(uMidY, v.y + 22, v.y + v.h - 22);
      const dx = Math.max(24, (x2 - x1) * 0.45);

      if (e.bidirectional && e.reverseLabel) {
        const offset = 14;
        const topY1 = clamp(uMidY - offset, u.y + 12, u.y + u.h - 12);
        const topY2 = clamp(targetY - offset, v.y + 12, v.y + v.h - 12);
        const botY1 = clamp(uMidY + offset, u.y + 12, u.y + u.h - 12);
        const botY2 = clamp(targetY + offset, v.y + 12, v.y + v.h - 12);
        return (
          drawSegment(x1, topY1, x1 + dx, topY1, x2 - dx, topY2, x2, topY2, false, true, e.label) +
          drawSegment(x2, botY2, x2 - dx, botY2, x1 + dx, botY1, x1, botY1, false, true, e.reverseLabel)
        );
      }
      return drawSegment(x1, uMidY, x1 + dx, uMidY, x2 - dx, targetY, x2, targetY, e.bidirectional, !e.undirected, e.label);
    } else {
      const y1 = u.y + u.h;
      const y2 = v.y;
      const uMidX = u.x + u.w / 2;
      const targetX = clamp(uMidX, v.x + 24, v.x + v.w - 24);
      const dy = Math.max(20, (y2 - y1) * 0.48);

      if (e.bidirectional && e.reverseLabel) {
        const w1 = measureText(e.label, 11, true, false) + 20;
        const w2 = measureText(e.reverseLabel, 11, true, false) + 20;
        const halfSpread = Math.min(
          Math.max(28, Math.ceil((w1 + w2) / 4) + 12),
          Math.floor(Math.min(u.w, v.w) / 2) - 16
        );
        const lx1 = uMidX - halfSpread;
        const lx2 = targetX - halfSpread;
        const rx1 = uMidX + halfSpread;
        const rx2 = targetX + halfSpread;
        const midY = (y1 + y2) / 2;

        // Draw curves, and place pills outside left/right of their respective lines so they never collide
        const mEnd = ' marker-end="' + arrowUrl + '"';
        const d1 = 'M ' + Math.round(lx1) + ' ' + Math.round(y1) + ' C ' + Math.round(lx1) + ' ' + Math.round(y1 + dy) + ', ' + Math.round(lx2) + ' ' + Math.round(y2 - dy) + ', ' + Math.round(lx2) + ' ' + Math.round(y2);
        const d2 = 'M ' + Math.round(rx2) + ' ' + Math.round(y2) + ' C ' + Math.round(rx2) + ' ' + Math.round(y2 - dy) + ', ' + Math.round(rx1) + ' ' + Math.round(y1 + dy) + ', ' + Math.round(rx1) + ' ' + Math.round(y1);
        const leftPillCx = Math.min(lx1, lx2) - w1 / 2 - 10;
        const rightPillCx = Math.max(rx1, rx2) + w2 / 2 + 10;
        bounds.expand(Math.min(lx1, lx2), y1, Math.max(rx1, rx2), y2);
        return (
          '<path d="' + d1 + '" class="dg-edge"' + dashAttr + mEnd + '/>' +
          '<path d="' + d2 + '" class="dg-edge"' + dashAttr + mEnd + '/>' +
          renderPill(leftPillCx, midY, e.label, bounds) +
          renderPill(rightPillCx, midY, e.reverseLabel, bounds)
        );
      }
      return drawSegment(uMidX, y1, uMidX, y1 + dy, targetX, y2 - dy, targetX, y2, e.bidirectional, !e.undirected, e.label);
    }
  }

  function renderFlow(spec, uid) {
    if (!spec.nodes.length) return '';
    const layout = layoutFlow(spec);
    const bounds = createBounds();
    const allNodes = spec.nodes.map(function (n) { return layout.byId[n.id]; });

    let edgesSvg = '';
    spec.edges.forEach(function (e, idx) {
      edgesSvg += renderFlowEdge(e, idx, layout, uid, bounds, allNodes);
    });

    let nodesSvg = '';
    allNodes.forEach(function (info) {
      nodesSvg += renderFlowNode(info, bounds);
    });

    const inner = makeDefs(uid) + '<g class="dg-edges">' + edgesSvg + '</g><g class="dg-nodes">' + nodesSvg + '</g>';
    return wrapSvg(inner, bounds, 18, spec.title || 'Schéma');
  }

  /* ------------------------------------------------------------------------
     4. Nested Container Renderer (`type: nested`)
     ------------------------------------------------------------------------ */

  function measureNestedBox(box) {
    const padX = 18;
    const padBottom = 16;
    const headerH = 28 + (box.sub ? box.sub.length * 18 : 0) + (box.items ? box.items.length * 19 : 0);

    let minW = measureText(box.label, 13.5, false, true) + 44;
    (box.sub || []).forEach(function (s) {
      minW = Math.max(minW, measureText(s, 12, true, false) + padX * 2);
    });
    (box.items || []).forEach(function (it) {
      minW = Math.max(minW, measureText(it, 12, true, false) + padX * 2 + 16);
    });

    const childMetrics = (box.children || []).map(measureNestedBox);
    let childrenW = 0;
    let childrenH = 0;
    childMetrics.forEach(function (cm, idx) {
      childrenW = Math.max(childrenW, cm.w);
      childrenH += cm.h + (idx > 0 ? 12 : 0);
    });

    const w = Math.max(220, minW, childrenW ? childrenW + padX * 2 : 0);
    const h = headerH + (childrenH ? 10 + childrenH + padBottom : 12);

    return { box: box, w: w, h: h, headerH: headerH, children: childMetrics };
  }

  function renderNestedBox(m, x, y, w, bounds) {
    const box = m.box;
    const h = m.h;
    const tone = normalizeTone(box.tone);
    bounds.expand(x, y, x + w, y + h);

    let svg = '<g class="dg-nested dg-tone-' + tone + '">';
    svg += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" class="dg-box dg-nested-box"/>';

    // Header badge + label
    const badgeW = Math.max(44, measureText(box.label, 12.5, true, true) + 18);
    svg += '<rect x="' + (x + 14) + '" y="' + (y + 10) + '" width="' + badgeW + '" height="22" rx="3" class="dg-badge-bg"/>';
    svg += '<text x="' + Math.round(x + 14 + badgeW / 2) + '" y="' + (y + 25) + '" text-anchor="middle" class="dg-badge-text">' + escapeXml(box.label) + '</text>';

    let cy = y + 32;
    (box.sub || []).forEach(function (s) {
      cy += 18;
      svg += '<text x="' + (x + 16) + '" y="' + cy + '" text-anchor="start" class="dg-sub">' + escapeXml(s) + '</text>';
    });
    (box.items || []).forEach(function (it) {
      cy += 19;
      svg += '<circle cx="' + (x + 20) + '" cy="' + (cy - 4) + '" r="2.2" class="dg-bullet-dot"/>';
      svg += '<text x="' + (x + 28) + '" y="' + cy + '" text-anchor="start" class="dg-item">' + escapeXml(it) + '</text>';
    });

    let childY = y + m.headerH + 10;
    m.children.forEach(function (cm) {
      svg += renderNestedBox(cm, x + 18, childY, w - 36, bounds);
      childY += cm.h + 12;
    });

    svg += '</g>';
    return svg;
  }

  function renderNested(spec) {
    if (!spec.boxes || !spec.boxes.length) return '';
    const bounds = createBounds();
    const metrics = spec.boxes.map(measureNestedBox);
    const maxW = metrics.reduce(function (m, it) { return Math.max(m, it.w); }, 0);
    let y = 0;
    let svg = '';
    metrics.forEach(function (m) {
      svg += renderNestedBox(m, 0, y, maxW, bounds);
      y += m.h + 16;
    });
    return wrapSvg(svg, bounds, 16, spec.title || 'Architecture imbriquée');
  }

  /* ------------------------------------------------------------------------
     5. Tree / Hierarchy Renderer (`type: tree`)
     ------------------------------------------------------------------------ */

  function renderTree(spec) {
    if (!spec.items || !spec.items.length) return '';
    const bounds = createBounds();
    const rows = [];

    function flatten(list, depth, parentRowIdx) {
      list.forEach(function (item) {
        const idx = rows.length;
        const labelW = measureText(item.label, 12.5, true, depth === 0);
        const noteW = item.note ? measureText(item.note, 11.5, false, false) : 0;
        const isDir = /\/$/.test(item.label) || (item.children && item.children.length > 0);
        rows.push({
          idx: idx,
          depth: depth,
          parentIdx: parentRowIdx,
          label: item.label,
          note: item.note || '',
          tone: normalizeTone(item.tone),
          isDir: isDir,
          labelW: labelW,
          noteW: noteW
        });
        if (item.children && item.children.length) {
          flatten(item.children, depth + 1, idx);
        }
      });
    }
    flatten(spec.items, 0, -1);

    const rowH = 30;
    const indentW = 26;
    const pillPadX = 10;

    // Align annotations cleanly in a single right column
    let maxRight = 0;
    rows.forEach(function (r) {
      const right = r.depth * indentW + r.labelW + pillPadX * 2;
      if (right > maxRight) maxRight = right;
    });
    const noteColX = maxRight + 28;

    let connectors = '';
    let nodes = '';

    // Precompute last child per parent for crisp vertical trunk lines
    const lastChildOf = Object.create(null);
    rows.forEach(function (r) {
      if (r.parentIdx !== -1) lastChildOf[r.parentIdx] = r.idx;
    });

    // Vertical trunk lines from each parent to its last child
    rows.forEach(function (r) {
      if (lastChildOf[r.idx] != null) {
        const trunkX = r.depth * indentW + 10;
        const y1 = r.idx * rowH + 24;
        const y2 = lastChildOf[r.idx] * rowH + 13;
        connectors += '<line x1="' + trunkX + '" y1="' + y1 + '" x2="' + trunkX + '" y2="' + y2 + '" class="dg-tree-line"/>';
      }
    });

    // Horizontal elbow + node pill + optional annotation
    rows.forEach(function (r) {
      const x = r.depth * indentW;
      const y = r.idx * rowH;
      const cy = y + 13;

      if (r.parentIdx !== -1) {
        const parentX = (r.depth - 1) * indentW + 10;
        connectors += '<path d="M ' + parentX + ' ' + (cy - 5) + ' Q ' + parentX + ' ' + cy + ' ' + (parentX + 5) + ' ' + cy + ' L ' + (x - 2) + ' ' + cy + '" class="dg-tree-line"/>';
      }

      const pillW = r.labelW + pillPadX * 2;
      const pillH = 24;
      const toneClass = r.tone !== 'default' ? ' dg-tone-' + r.tone : (r.isDir ? ' dg-tone-accent' : '');

      nodes += '<g class="dg-tree-node' + toneClass + '">';
      nodes += '<rect x="' + x + '" y="' + (y + 1) + '" width="' + pillW + '" height="' + pillH + '" rx="3" class="dg-tree-pill"/>';
      nodes += '<text x="' + (x + pillPadX) + '" y="' + (y + 17) + '" class="dg-tree-label' + (r.isDir ? ' is-dir' : '') + '">' + escapeXml(r.label) + '</text>';
      bounds.expand(x, y + 1, x + pillW, y + 1 + pillH);

      if (r.note) {
        // Subtle dotted leader from pill to note
        const leaderX1 = x + pillW + 6;
        const leaderX2 = noteColX - 8;
        if (leaderX2 > leaderX1 + 6) {
          nodes += '<line x1="' + leaderX1 + '" y1="' + cy + '" x2="' + leaderX2 + '" y2="' + cy + '" class="dg-tree-leader"/>';
        }
        nodes += '<text x="' + noteColX + '" y="' + (y + 17) + '" class="dg-tree-note">' + escapeXml(r.note) + '</text>';
        bounds.expand(noteColX, y + 2, noteColX + r.noteW + 4, y + 22);
      }

      nodes += '</g>';
    });

    const inner = '<g class="dg-tree-lines">' + connectors + '</g><g class="dg-tree-nodes">' + nodes + '</g>';
    return wrapSvg(inner, bounds, 16, spec.title || 'Arborescence');
  }

  /* ------------------------------------------------------------------------
     6. Public API
     ------------------------------------------------------------------------ */

  function render(source) {
    const spec = parseSpec(source);
    if (!spec) return '';
    const uid = 'dg-' + (++instanceCounter);
    if (spec.type === 'nested') return renderNested(spec);
    if (spec.type === 'tree') return renderTree(spec);
    return renderFlow(spec, uid);
  }

  const api = {
    isStructuredSpec: isStructuredSpec,
    parse: parseSpec,
    render: render
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.JavaAcademyDiagram = api;
})(typeof window !== 'undefined' ? window : globalThis);
