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
  const MIN_READABLE_SCALE = 0.85;
  // Hauteur cible maximale d'un schéma (px, unités du viewBox) avant de changer d'orientation / d'empaqueter.
  const TARGET_MAX_HEIGHT = 540;

  const TONES = {
    default: true,
    accent: true,
    green: true,
    amber: true,
    red: true,
    muted: true
  };

  const SHAPES = {
    rect: true,
    pill: true,
    diamond: true,
    database: true,
    circle: true,
    note: true
  };

  function normalizeShape(shape) {
    const s = String(shape || 'rect').toLowerCase().trim();
    if (s === 'stadium' || s === 'rounded' || s === 'oval') return 'pill';
    if (s === 'cylinder' || s === 'db' || s === 'storage') return 'database';
    if (s === 'rhombus' || s === 'decision') return 'diamond';
    return SHAPES[s] ? s : 'rect';
  }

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
        return Boolean(
          parsed && typeof parsed === 'object' && (
            parsed.nodes || parsed.root || parsed.items || parsed.boxes ||
            parsed.participants || parsed.classes || parsed.stack || parsed.heap || parsed.states ||
            parsed.actors || parsed.usecases || parsed.packages || parsed.actions || parsed.lanes
          )
        );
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
      let body = '';
      const itemMatch = trimmed.match(/^[-*]\s+(.+)$/);
      const rcMatch = !itemMatch && trimmed.match(/^(?:root|child)\s+(.+)$/i);
      if (itemMatch) body = itemMatch[1].trim();
      else if (rcMatch) body = rcMatch[1].trim();
      else continue;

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
      body = parseQuotedOrRaw(body);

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
   * Parse UML class / ERD DSL (`type: class`).
   */
  function parseClassDsl(lines, meta) {
    const classes = [];
    const byId = Object.create(null);
    const relations = [];
    let current = null;

    function ensure(id) {
      if (!byId[id]) {
        byId[id] = { id: id, name: id, stereotype: '', fields: [], methods: [], tone: 'default' };
        classes.push(byId[id]);
      }
      return byId[id];
    }

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();
      if (!trimmed || trimmed.charAt(0) === '#') continue;
      if (/^(?:type|dir|direction|title|caption)\s*:/i.test(trimmed)) continue;

      const clsMatch = trimmed.match(/^(class|object|interface|abstract|note)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[(\w+)\])?$/i);
      if (clsMatch) {
        const kw = clsMatch[1].toLowerCase();
        const cls = ensure(clsMatch[2]);
        if (clsMatch[3]) cls.name = clsMatch[3].trim();
        if (clsMatch[4]) cls.tone = normalizeTone(clsMatch[4]);
        if (kw === 'object') { cls.instance = true; }
        else if (kw === 'interface') { cls.stereotype = cls.stereotype || 'interface'; }
        else if (kw === 'abstract') { cls.abstract = true; cls.stereotype = cls.stereotype || 'abstract'; }
        else if (kw === 'note') { cls.isNote = true; cls.tone = clsMatch[4] ? normalizeTone(clsMatch[4]) : 'amber'; }
        current = cls;
        continue;
      }

      if (current && /^\s+/.test(raw)) {
        const stMatch = trimmed.match(/^(?:stereotype|kind)\s*:\s*(.+)$/i);
        if (stMatch) {
          current.stereotype = parseQuotedOrRaw(stMatch[1]).replace(/^«|»$/g, '').replace(/^<<|>>$/g, '');
          continue;
        }
        if (/^(?:abstract)\s*:\s*(true|1|yes)$/i.test(trimmed)) { current.abstract = true; continue; }
        if (/^(?:instance|object)\s*:\s*(true|1|yes)$/i.test(trimmed)) { current.instance = true; continue; }
        const fldMatch = trimmed.match(/^(?:field|attr|attribute)\s*:?\s*(.+)$/i);
        if (fldMatch) {
          const val = parseQuotedOrRaw(fldMatch[1]);
          if (val) current.fields.push(val);
          continue;
        }
        const mthMatch = trimmed.match(/^method\s*:?\s*(.+)$/i);
        if (mthMatch) {
          const val = parseQuotedOrRaw(mthMatch[1]);
          if (val) current.methods.push(val);
          continue;
        }
        if (current.isNote) {
          current.fields.push(parseQuotedOrRaw(trimmed));
          continue;
        }
        if (/^[+\-#~]/.test(trimmed) || trimmed.indexOf('(') !== -1 || trimmed.indexOf('=') !== -1 || trimmed.indexOf(':') !== -1) {
          if (trimmed.indexOf('(') !== -1 && trimmed.indexOf(')') !== -1 && !current.instance) {
            current.methods.push(trimmed);
          } else {
            current.fields.push(trimmed);
          }
          continue;
        }
      }

      const relMatch = trimmed.match(/^([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?\s*(<\|--|\.\.\|>|--\|>|<--\.\.|\*--|o--|\.\.>|<--|\.\.|-->|->|--)\s*(?:"([^"]+)"\s+)?([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/);
      if (relMatch) {
        current = null;
        let from = relMatch[1];
        let fromCard = relMatch[2] ? relMatch[2].trim() : '';
        const op = relMatch[3];
        let toCard = relMatch[4] ? relMatch[4].trim() : '';
        let to = relMatch[5];
        const label = relMatch[6] ? relMatch[6].trim() : '';
        let kind = 'association';
        if (op === '<|--') { const tmp = from; from = to; to = tmp; const tc = fromCard; fromCard = toCard; toCard = tc; kind = 'extends'; }
        else if (op === '--|>') { kind = 'extends'; }
        else if (op === '..|>') { kind = 'implements'; }
        else if (op === '<--..') { const tmp = from; from = to; to = tmp; const tc = fromCard; fromCard = toCard; toCard = tc; kind = 'implements'; }
        else if (op === '*--') { kind = 'composition'; }
        else if (op === 'o--') { kind = 'aggregation'; }
        else if (op === '..>') { kind = 'uses'; }
        else if (op === '..') { kind = 'assoc'; }
        else if (op === '-->' || op === '->') { kind = 'navigable'; }
        else if (op === '<--') { const tmp = from; from = to; to = tmp; const tc = fromCard; fromCard = toCard; toCard = tc; kind = 'navigable'; }
        ensure(from);
        ensure(to);
        if (from !== to) {
          relations.push({ from: from, to: to, kind: kind, label: label, multiplicity: '', fromCard: fromCard, toCard: toCard });
        }
      }
    }

    return {
      type: 'class',
      dir: meta.dir === 'LR' ? 'LR' : 'TB',
      title: meta.title || '',
      caption: meta.caption || '',
      classes: classes,
      relations: relations
    };
  }

  /**
   * Parse state machine / lifecycle DSL (`type: state`).
   */
  function parseStateDsl(lines, meta) {
    const states = [];
    const byId = Object.create(null);
    const transitions = [];
    const groups = [];
    let current = null;
    let currentGroup = null;

    function ensure(id) {
      if (!byId[id]) {
        byId[id] = { id: id, label: id, sub: '', internals: [], kind: 'state', initial: false, final: false, tone: 'default' };
        states.push(byId[id]);
      }
      return byId[id];
    }

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();
      if (!trimmed || trimmed.charAt(0) === '#') continue;
      if (/^(?:type|dir|direction|title|caption)\s*:/i.test(trimmed)) continue;

      const grpMatch = trimmed.match(/^(?:group|composite)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[(\w+)\])?$/i);
      if (grpMatch) {
        current = null;
        currentGroup = { id: grpMatch[1], label: grpMatch[2] ? grpMatch[2].trim() : grpMatch[1], tone: normalizeTone(grpMatch[3] || 'muted'), states: [] };
        groups.push(currentGroup);
        continue;
      }
      if (/^end$/i.test(trimmed)) {
        currentGroup = null;
        current = null;
        continue;
      }

      const stMatch = trimmed.match(/^(state|decision|junction|history)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[(\w+)\])?$/i);
      if (stMatch) {
        const kw = stMatch[1].toLowerCase();
        const st = ensure(stMatch[2]);
        if (stMatch[3]) st.label = stMatch[3].trim();
        else if (kw === 'history') st.label = 'H';
        else if (kw === 'decision' || kw === 'junction') st.label = '';
        if (stMatch[4]) st.tone = normalizeTone(stMatch[4]);
        st.kind = kw;
        if (currentGroup && currentGroup.states.indexOf(st.id) === -1) currentGroup.states.push(st.id);
        current = st;
        continue;
      }

      if (current && /^\s+/.test(raw)) {
        const kv = trimmed.match(/^([a-zA-Z]+)\s*[:/]\s*(.+)$/);
        if (kv) {
          const k = kv[1].toLowerCase();
          const v = parseQuotedOrRaw(kv[2]);
          if (k === 'initial' || k === 'start') current.initial = v === 'true' || v === '1' || v === 'yes';
          else if (k === 'final' || k === 'end') current.final = v === 'true' || v === '1' || v === 'yes';
          else if (k === 'kind') current.kind = v.toLowerCase();
          else if (k === 'entry' || k === 'exit' || k === 'do' || k === 'on') current.internals.push(k + ' / ' + v);
          else if (k === 'sub' || k === 'sublabel' || k === 'description') current.sub = current.sub ? (current.sub + ' · ' + v) : v;
          else if (k === 'tone') current.tone = normalizeTone(v);
          continue;
        }
      }

      const trMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\s*(-->|->)\s*([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/);
      if (trMatch) {
        current = null;
        ensure(trMatch[1]);
        ensure(trMatch[3]);
        transitions.push({
          from: trMatch[1],
          to: trMatch[3],
          label: trMatch[4] ? trMatch[4].trim() : '',
          dashed: trMatch[2] === '-->'
        });
      }
    }

    return {
      type: 'state',
      dir: meta.dir === 'TB' ? 'TB' : 'LR',
      title: meta.title || '',
      caption: meta.caption || '',
      states: states,
      transitions: transitions,
      groups: groups
    };
  }

  /**
   * Parse UML Sequence diagram DSL (`type: sequence`).
   */
  function parseSequenceDsl(lines, meta) {
    const participants = [];
    const byId = Object.create(null);
    const messages = [];
    const fragments = [];
    const fragStack = [];

    function ensure(id, label, opts) {
      if (!byId[id]) {
        byId[id] = {
          id: id,
          label: label || id,
          sub: (opts && opts.sub) || '',
          tone: normalizeTone(opts && opts.tone),
          actor: Boolean(opts && opts.actor),
          destroyAt: -1
        };
        participants.push(byId[id]);
      } else if (opts) {
        if (label) byId[id].label = label;
        if (opts.sub) byId[id].sub = opts.sub;
        if (opts.tone) byId[id].tone = normalizeTone(opts.tone);
        if (opts.actor) byId[id].actor = true;
      }
      return byId[id];
    }

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.charAt(0) === '#') continue;
      if (/^(?:type|dir|direction|title|caption)\s*:/i.test(trimmed)) continue;

      const pMatch = trimmed.match(/^(actor|participant|object)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[(\w+)\])?$/i);
      if (pMatch) {
        const kw = pMatch[1].toLowerCase();
        ensure(pMatch[2], pMatch[3] ? pMatch[3].trim() : pMatch[2], {
          actor: kw === 'actor',
          tone: pMatch[4] || (kw === 'actor' ? 'accent' : 'default')
        });
        continue;
      }

      const fragOpen = trimmed.match(/^(alt|opt|loop|par|break|critical)\s*(.*)$/i);
      if (fragOpen) {
        const f = {
          kind: fragOpen[1].toLowerCase(),
          guard: fragOpen[2] ? parseQuotedOrRaw(fragOpen[2].trim()) : '',
          startIdx: messages.length,
          endIdx: messages.length - 1,
          sections: []
        };
        fragStack.push(f);
        fragments.push(f);
        continue;
      }

      const elseMatch = trimmed.match(/^else(?:\s+(.*))?$/i);
      if (elseMatch && fragStack.length) {
        const top = fragStack[fragStack.length - 1];
        top.sections.push({
          idx: messages.length,
          guard: elseMatch[1] ? parseQuotedOrRaw(elseMatch[1].trim()) : ''
        });
        continue;
      }

      if (/^end$/i.test(trimmed) && fragStack.length) {
        const done = fragStack.pop();
        done.endIdx = Math.max(done.startIdx, messages.length - 1);
        continue;
      }

      const refMatch = trimmed.match(/^ref\s+"([^"]+)"(?:\s*\[([^\]]+)\])?$/i);
      if (refMatch) {
        messages.push({ from: '', to: '', label: refMatch[1].trim(), kind: 'ref', note: '', refTargets: refMatch[2] ? refMatch[2].split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [] });
        continue;
      }

      const destMatch = trimmed.match(/^destroy\s+([A-Za-z0-9_.-]+)$/i);
      if (destMatch) {
        const p = ensure(destMatch[1]);
        p.destroyAt = Math.max(0, messages.length - 1);
        continue;
      }

      const noteMatch = trimmed.match(/^note\s*:\s*(.+)$/i);
      if (noteMatch && messages.length) {
        messages[messages.length - 1].note = parseQuotedOrRaw(noteMatch[1].trim());
        continue;
      }

      const msgMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\s*(-->>|-->|->>|->)\s*([A-Za-z0-9_.-]+)\s*:\s*(.+)$/);
      if (msgMatch) {
        const from = msgMatch[1];
        const op = msgMatch[2];
        const to = msgMatch[3];
        const label = msgMatch[4].trim();
        ensure(from);
        ensure(to);
        const kind = (op === '-->' || op === '-->>') ? 'return' : (op === '->>' ? 'async' : 'sync');
        messages.push({ from: from, to: to, label: label, kind: kind, note: '' });
      }
    }

    while (fragStack.length) {
      const open = fragStack.pop();
      open.endIdx = Math.max(open.startIdx, messages.length - 1);
    }

    return {
      type: 'sequence',
      title: meta.title || '',
      caption: meta.caption || '',
      participants: participants,
      messages: messages,
      fragments: fragments
    };
  }

  /**
   * Parse UML Use Case diagram DSL (`type: usecase`).
   */
  function parseUseCaseDsl(lines, meta) {
    let systemName = meta.title || 'Système';
    const actors = [];
    const actorById = Object.create(null);
    const usecases = [];
    const ucById = Object.create(null);
    const relations = [];

    function ensureActor(id, label, role, nonHuman) {
      if (!actorById[id]) {
        actorById[id] = {
          id: id,
          label: label || id,
          role: role === 'secondary' ? 'secondary' : 'primary',
          nonHuman: Boolean(nonHuman),
          tone: role === 'secondary' ? 'muted' : 'accent'
        };
        actors.push(actorById[id]);
      } else {
        if (label) actorById[id].label = label;
        if (role) {
          actorById[id].role = role === 'secondary' ? 'secondary' : 'primary';
          actorById[id].tone = role === 'secondary' ? 'muted' : 'accent';
        }
        if (nonHuman) actorById[id].nonHuman = true;
      }
      return actorById[id];
    }

    function ensureUc(id, label, tone) {
      if (!ucById[id]) {
        ucById[id] = { id: id, label: label || id, tone: normalizeTone(tone) };
        usecases.push(ucById[id]);
      } else {
        if (label) ucById[id].label = label;
        if (tone) ucById[id].tone = normalizeTone(tone);
      }
      return ucById[id];
    }

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.charAt(0) === '#') continue;
      if (/^(?:type|dir|direction|title|caption)\s*:/i.test(trimmed)) continue;

      const sysMatch = trimmed.match(/^system\s+(.+)$/i);
      if (sysMatch) {
        systemName = parseQuotedOrRaw(sysMatch[1].trim());
        continue;
      }

      const actMatch = trimmed.match(/^actor\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[([^\]]+)\])?$/i);
      if (actMatch) {
        const flags = String(actMatch[3] || '').toLowerCase();
        const role = flags.indexOf('secondary') !== -1 || flags.indexOf('secondaire') !== -1 ? 'secondary' : 'primary';
        const nonHuman = flags.indexOf('system') !== -1 || flags.indexOf('materiel') !== -1 || flags.indexOf('nonhuman') !== -1;
        ensureActor(actMatch[1], actMatch[2] ? actMatch[2].trim() : actMatch[1], role, nonHuman);
        continue;
      }

      const ucMatch = trimmed.match(/^(?:uc|usecase)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[(\w+)\])?$/i);
      if (ucMatch) {
        ensureUc(ucMatch[1], ucMatch[2] ? ucMatch[2].trim() : ucMatch[1], ucMatch[3]);
        continue;
      }

      const relMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\s*(<\|--|--\|>|\.\.>|<--\.\.|--|->|-->)\s*([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/);
      if (relMatch) {
        let from = relMatch[1];
        const op = relMatch[2];
        let to = relMatch[3];
        const label = relMatch[4] ? relMatch[4].trim() : '';
        let kind = 'association';
        if (op === '<|--') { const tmp = from; from = to; to = tmp; kind = 'generalization'; }
        else if (op === '--|>') { kind = 'generalization'; }
        else if (op === '..>') {
          kind = /extend/i.test(label) ? 'extend' : (/include/i.test(label) ? 'include' : 'dependency');
        } else if (op === '<--..') {
          const tmp = from; from = to; to = tmp;
          kind = /extend/i.test(label) ? 'extend' : (/include/i.test(label) ? 'include' : 'dependency');
        }
        if (!actorById[from] && !ucById[from]) {
          if (actorById[to]) ensureActor(from, from, actorById[to].role, false);
          else ensureUc(from, from);
        }
        if (!actorById[to] && !ucById[to]) {
          if (actorById[from] && kind === 'generalization') ensureActor(to, to, actorById[from].role, false);
          else ensureUc(to, to);
        }
        if (from !== to) {
          relations.push({ from: from, to: to, kind: kind, label: label });
        }
      }
    }

    return {
      type: 'usecase',
      title: meta.title || systemName,
      caption: meta.caption || '',
      system: systemName,
      actors: actors,
      usecases: usecases,
      relations: relations
    };
  }

  /**
   * Parse UML Package diagram DSL (`type: package`).
   */
  function parsePackageDsl(lines, meta) {
    const packages = [];
    const byId = Object.create(null);
    const dependencies = [];
    let current = null;

    function ensure(id, label, tone) {
      if (!byId[id]) {
        byId[id] = { id: id, label: label || id, items: [], tone: normalizeTone(tone) };
        packages.push(byId[id]);
      } else {
        if (label) byId[id].label = label;
        if (tone) byId[id].tone = normalizeTone(tone);
      }
      return byId[id];
    }

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();
      if (!trimmed || trimmed.charAt(0) === '#') continue;
      if (/^(?:type|dir|direction|title|caption)\s*:/i.test(trimmed)) continue;

      const pkgMatch = trimmed.match(/^(?:pkg|package)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[(\w+)\])?$/i);
      if (pkgMatch) {
        current = ensure(pkgMatch[1], pkgMatch[2] ? pkgMatch[2].trim() : pkgMatch[1], pkgMatch[3]);
        continue;
      }

      if (current && /^\s+/.test(raw) && !/\.\.>|--|->/.test(trimmed)) {
        const cleaned = trimmed.replace(/^item\s*:\s*/i, '').trim();
        if (cleaned) current.items.push(parseQuotedOrRaw(cleaned));
        continue;
      }

      const depMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\s*(\.\.>|-->|->)\s*([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/);
      if (depMatch) {
        current = null;
        const from = depMatch[1];
        const to = depMatch[3];
        const label = depMatch[4] ? depMatch[4].trim() : '';
        ensure(from);
        ensure(to);
        if (from !== to) {
          const kind = /import/i.test(label) ? 'import' : (/access|acces/i.test(label) ? 'access' : (/merge/i.test(label) ? 'merge' : 'dependency'));
          dependencies.push({ from: from, to: to, kind: kind, label: label || (kind !== 'dependency' ? '«' + kind + '»' : '') });
        }
      }
    }

    return {
      type: 'package',
      dir: meta.dir === 'TB' ? 'TB' : 'LR',
      title: meta.title || '',
      caption: meta.caption || '',
      packages: packages,
      dependencies: dependencies
    };
  }

  /**
   * Parse UML Activity diagram DSL (`type: activity`).
   */
  function parseActivityDsl(lines, meta) {
    const lanes = [];
    const laneById = Object.create(null);
    const nodes = [];
    const byId = Object.create(null);
    const edges = [];
    let currentLane = '';

    function ensureLane(id, label) {
      if (!laneById[id]) {
        laneById[id] = { id: id, label: label || id };
        lanes.push(laneById[id]);
      } else if (label) {
        laneById[id].label = label;
      }
      return id;
    }

    function ensureNode(id, kind, label, tone) {
      if (!byId[id]) {
        byId[id] = {
          id: id,
          kind: kind || 'action',
          label: label != null ? label : id,
          tone: normalizeTone(tone),
          lane: currentLane
        };
        nodes.push(byId[id]);
      } else {
        if (kind) byId[id].kind = kind;
        if (label != null && label !== '') byId[id].label = label;
        if (tone) byId[id].tone = normalizeTone(tone);
        if (!byId[id].lane && currentLane) byId[id].lane = currentLane;
      }
      return byId[id];
    }

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.charAt(0) === '#') continue;
      if (/^(?:type|dir|direction|title|caption)\s*:/i.test(trimmed)) continue;

      const laneMatch = trimmed.match(/^(?:lane|partition|swimlane)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?$/i);
      if (laneMatch) {
        currentLane = ensureLane(laneMatch[1], laneMatch[2] ? laneMatch[2].trim() : laneMatch[1]);
        continue;
      }
      if (/^endlane$/i.test(trimmed)) {
        currentLane = '';
        continue;
      }

      const ctrlSolo = trimmed.match(/^(start|end|flowend)(?:\s+([A-Za-z0-9_.-]+))?$/i);
      if (ctrlSolo) {
        const kw = ctrlSolo[1].toLowerCase();
        const id = ctrlSolo[2] || kw;
        ensureNode(id, kw, '', kw === 'start' ? 'accent' : 'default');
        continue;
      }

      const nodeMatch = trimmed.match(/^(action|decision|merge|fork|join|object|buffer|datastore|exception)\s+([A-Za-z0-9_.-]+)(?:\s+"([^"]+)")?(?:\s*\[(\w+)\])?$/i);
      if (nodeMatch) {
        const kw = nodeMatch[1].toLowerCase();
        const lbl = nodeMatch[3] != null ? nodeMatch[3].trim() : ((kw === 'fork' || kw === 'join' || kw === 'merge') ? '' : nodeMatch[2]);
        ensureNode(nodeMatch[2], kw, lbl, nodeMatch[4] || (kw === 'exception' ? 'red' : (kw === 'object' || kw === 'buffer' || kw === 'datastore' ? 'amber' : 'default')));
        continue;
      }

      const edgeMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\s*(~>|-->|->)\s*([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/);
      if (edgeMatch) {
        const from = edgeMatch[1];
        const op = edgeMatch[2];
        const to = edgeMatch[3];
        const label = edgeMatch[4] ? edgeMatch[4].trim() : '';
        if (!byId[from]) ensureNode(from, (from === 'start' || from === 'end' || from === 'flowend') ? from : 'action', from === 'start' || from === 'end' || from === 'flowend' ? '' : from);
        if (!byId[to]) ensureNode(to, (to === 'start' || to === 'end' || to === 'flowend') ? to : 'action', to === 'start' || to === 'end' || to === 'flowend' ? '' : to);
        edges.push({
          from: from,
          to: to,
          label: label,
          exception: op === '~>',
          dashed: op === '-->'
        });
      }
    }

    return {
      type: 'activity',
      dir: meta.dir === 'LR' ? 'LR' : 'TB',
      title: meta.title || '',
      caption: meta.caption || '',
      lanes: lanes,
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
    if (meta.type === 'class' || meta.type === 'object') return parseClassDsl(lines, meta);
    if (meta.type === 'state') return parseStateDsl(lines, meta);
    if (meta.type === 'sequence') return parseSequenceDsl(lines, meta);
    if (meta.type === 'usecase' || meta.type === 'use-case') return parseUseCaseDsl(lines, meta);
    if (meta.type === 'package') return parsePackageDsl(lines, meta);
    if (meta.type === 'activity') return parseActivityDsl(lines, meta);
    return parseFlowDsl(lines, meta);
  }

  function normalizeSubList(value) {
    if (Array.isArray(value)) {
      return value.filter(function (v) { return v != null && String(v).trim() !== ''; }).map(String);
    }
    if (value != null && String(value).trim() !== '') {
      return [String(value)];
    }
    return [];
  }

  function normalizeNestedBoxObj(box, idx) {
    if (!box || typeof box !== 'object') return null;
    const rawSub = box.sub != null ? box.sub : (box.sublabel != null ? box.sublabel : box.subtitle);
    return {
      id: String(box.id || ('b' + idx)),
      label: String(box.label || box.id || ('Box ' + (idx + 1))),
      sub: normalizeSubList(rawSub),
      items: Array.isArray(box.items) ? box.items.filter(function (v) { return v != null; }).map(String) : [],
      tone: normalizeTone(box.tone),
      children: Array.isArray(box.children)
        ? box.children.map(normalizeNestedBoxObj).filter(Boolean)
        : []
    };
  }

  function normalizeTreeItemObj(item, idx) {
    if (typeof item === 'string') {
      return { label: item, note: '', tone: 'default', children: [] };
    }
    if (!item || typeof item !== 'object') return null;
    const label = item.label != null ? item.label : (item.name != null ? item.name : (item.title != null ? item.title : ('item-' + idx)));
    return {
      label: String(label),
      note: item.note != null ? String(item.note) : (item.description != null ? String(item.description) : ''),
      tone: normalizeTone(item.tone),
      children: Array.isArray(item.children)
        ? item.children.map(normalizeTreeItemObj).filter(Boolean)
        : []
    };
  }

  function normalizeGridPos(pos) {
    if (!pos || typeof pos !== 'object' || Array.isArray(pos)) return null;
    if (pos.col == null || pos.row == null) return null;
    const col = Number(pos.col);
    const row = Number(pos.row);
    if (!isFinite(col) || !isFinite(row)) return null;
    return { col: Math.max(0, Math.floor(col)), row: Math.max(0, Math.floor(row)) };
  }

  function normalizeDirection(raw) {
    const d = String(raw || 'LR').toUpperCase().trim();
    if (d === 'TB' || d === 'TD' || d === 'VERTICAL' || d === 'TOP-TO-BOTTOM' || d === 'TOP_TO_BOTTOM') {
      return 'TB';
    }
    return 'LR';
  }

  function normalizeObjectSpec(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const rawType = String(obj.type || '').toLowerCase().trim();
    const type = (rawType === 'use-case' ? 'usecase' : (rawType === 'object' ? 'class' : rawType)) || (
      Array.isArray(obj.actors) || Array.isArray(obj.usecases) ? 'usecase'
        : Array.isArray(obj.packages) ? 'package'
          : (Array.isArray(obj.lanes) || Array.isArray(obj.actions)) ? 'activity'
            : Array.isArray(obj.participants) ? 'sequence'
              : Array.isArray(obj.classes) ? 'class'
                : (Array.isArray(obj.stack) || Array.isArray(obj.heap)) ? 'memory'
                  : Array.isArray(obj.states) ? 'state'
                    : Array.isArray(obj.boxes) ? 'nested'
                      : 'flow'
    );
    if (type === 'usecase') {
      const actors = [];
      const actorById = Object.create(null);
      (Array.isArray(obj.actors) ? obj.actors : []).forEach(function (a, idx) {
        if (typeof a === 'string' && a.trim()) a = { id: a.trim(), label: a.trim() };
        if (!a || typeof a !== 'object') return;
        const id = String(a.id != null ? a.id : (a.label || a.name || ('a' + idx))).trim();
        if (!id || actorById[id]) return;
        const role = String(a.role || 'primary').toLowerCase() === 'secondary' ? 'secondary' : 'primary';
        actorById[id] = {
          id: id,
          label: String(a.label || a.name || id).trim(),
          role: role,
          nonHuman: Boolean(a.nonHuman || a.kind === 'system'),
          tone: normalizeTone(a.tone || (role === 'secondary' ? 'muted' : 'accent'))
        };
        actors.push(actorById[id]);
      });
      const usecases = [];
      const ucById = Object.create(null);
      (Array.isArray(obj.usecases) ? obj.usecases : []).forEach(function (u, idx) {
        if (typeof u === 'string' && u.trim()) u = { id: u.trim(), label: u.trim() };
        if (!u || typeof u !== 'object') return;
        const id = String(u.id != null ? u.id : (u.label || u.name || ('uc' + idx))).trim();
        if (!id || ucById[id]) return;
        ucById[id] = { id: id, label: String(u.label || u.name || id).trim(), tone: normalizeTone(u.tone) };
        usecases.push(ucById[id]);
      });
      const relations = (Array.isArray(obj.relations) ? obj.relations : (Array.isArray(obj.edges) ? obj.edges : [])).map(function (r) {
        if (!r || typeof r !== 'object') return null;
        const from = String(r.from != null ? r.from : r.source || '').trim();
        const to = String(r.to != null ? r.to : r.target || '').trim();
        if (!from || !to || from === to) return null;
        const rk = String(r.kind || r.type || 'association').toLowerCase().trim();
        const kind = (rk === 'include' || rk === 'includes') ? 'include'
          : (rk === 'extend' || rk === 'extends') ? 'extend'
            : (rk === 'generalization' || rk === 'inherits') ? 'generalization'
              : (rk === 'dependency' ? 'dependency' : 'association');
        return { from: from, to: to, kind: kind, label: String(r.label || '').trim() };
      }).filter(Boolean);
      return {
        type: 'usecase',
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        system: String(obj.system || obj.title || 'Système').trim(),
        actors: actors,
        usecases: usecases,
        relations: relations
      };
    }
    if (type === 'package') {
      const packages = [];
      const byId = Object.create(null);
      (Array.isArray(obj.packages) ? obj.packages : []).forEach(function (p, idx) {
        if (typeof p === 'string' && p.trim()) p = { id: p.trim(), label: p.trim() };
        if (!p || typeof p !== 'object') return;
        const id = String(p.id != null ? p.id : (p.label || p.name || ('pkg' + idx))).trim();
        if (!id || byId[id]) return;
        byId[id] = {
          id: id,
          label: String(p.label || p.name || id).trim(),
          items: Array.isArray(p.items) ? p.items.filter(function (v) { return v != null && String(v).trim() !== ''; }).map(String) : [],
          tone: normalizeTone(p.tone)
        };
        packages.push(byId[id]);
      });
      const dependencies = (Array.isArray(obj.dependencies) ? obj.dependencies : (Array.isArray(obj.relations) ? obj.relations : (Array.isArray(obj.edges) ? obj.edges : []))).map(function (d) {
        if (!d || typeof d !== 'object') return null;
        const from = String(d.from != null ? d.from : d.source || '').trim();
        const to = String(d.to != null ? d.to : d.target || '').trim();
        if (!from || !to || from === to) return null;
        const dk = String(d.kind || d.type || 'dependency').toLowerCase().trim();
        const kind = (dk === 'import' || dk === 'access' || dk === 'merge') ? dk : 'dependency';
        return { from: from, to: to, kind: kind, label: String(d.label || (kind !== 'dependency' ? '«' + kind + '»' : '')).trim() };
      }).filter(Boolean);
      return {
        type: 'package',
        dir: normalizeDirection(obj.dir || obj.direction || 'LR'),
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        packages: packages,
        dependencies: dependencies
      };
    }
    if (type === 'activity') {
      const lanes = (Array.isArray(obj.lanes) ? obj.lanes : (Array.isArray(obj.partitions) ? obj.partitions : [])).map(function (l, idx) {
        if (typeof l === 'string' && l.trim()) return { id: l.trim(), label: l.trim() };
        if (!l || typeof l !== 'object') return null;
        const id = String(l.id || l.label || l.name || ('lane' + idx)).trim();
        return { id: id, label: String(l.label || l.name || id).trim() };
      }).filter(Boolean);
      const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : (Array.isArray(obj.actions) ? obj.actions : []);
      const nodes = rawNodes.map(function (n, idx) {
        if (typeof n === 'string' && n.trim()) return { id: n.trim(), kind: 'action', label: n.trim(), tone: 'default', lane: '' };
        if (!n || typeof n !== 'object') return null;
        const id = String(n.id != null ? n.id : (n.label || ('a' + idx))).trim();
        const kind = String(n.kind || 'action').toLowerCase().trim();
        return {
          id: id,
          kind: kind,
          label: n.label != null ? String(n.label).trim() : ((kind === 'start' || kind === 'end' || kind === 'flowend' || kind === 'fork' || kind === 'join' || kind === 'merge') ? '' : id),
          tone: normalizeTone(n.tone),
          lane: n.lane ? String(n.lane).trim() : (n.partition ? String(n.partition).trim() : '')
        };
      }).filter(Boolean);
      const rawEdges = Array.isArray(obj.edges) ? obj.edges : (Array.isArray(obj.transitions) ? obj.transitions : []);
      const edges = rawEdges.map(function (e) {
        if (!e || typeof e !== 'object') return null;
        const from = String(e.from != null ? e.from : e.source || '').trim();
        const to = String(e.to != null ? e.to : e.target || '').trim();
        if (!from || !to) return null;
        return {
          from: from,
          to: to,
          label: String(e.label || e.guard || '').trim(),
          exception: Boolean(e.exception),
          dashed: Boolean(e.dashed)
        };
      }).filter(Boolean);
      return {
        type: 'activity',
        dir: normalizeDirection(obj.dir || obj.direction || 'TB'),
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        lanes: lanes,
        nodes: nodes,
        edges: edges
      };
    }
    if (type === 'nested') {
      const rawBoxes = Array.isArray(obj.boxes) ? obj.boxes : (obj.root ? [obj.root] : []);
      return {
        type: 'nested',
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        boxes: rawBoxes.map(normalizeNestedBoxObj).filter(Boolean)
      };
    }
    if (type === 'tree') {
      const rawItems = Array.isArray(obj.items) ? obj.items : (obj.root ? [obj.root] : []);
      return {
        type: 'tree',
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        items: rawItems.map(normalizeTreeItemObj).filter(Boolean)
      };
    }
    if (type === 'sequence') {
      const participants = [];
      const byId = Object.create(null);
      (Array.isArray(obj.participants) ? obj.participants : []).forEach(function (p, idx) {
        if (typeof p === 'string' && p.trim()) p = { id: p.trim(), label: p.trim() };
        if (!p || typeof p !== 'object') return;
        const id = String(p.id != null ? p.id : (p.name || ('p' + idx))).trim() || ('p' + idx);
        const label = String(p.label != null ? p.label : (p.name || p.title || id)).trim() || id;
        const sub = String(p.sublabel || p.subtitle || p.sub || '').trim();
        if (!byId[id]) {
          byId[id] = { id: id, label: label, sub: sub, tone: normalizeTone(p.tone), actor: Boolean(p.actor), destroyAt: Number.isInteger(p.destroyAt) ? p.destroyAt : -1 };
          participants.push(byId[id]);
        }
      });
      function ensureParticipant(raw) {
        const key = String(raw || '').trim();
        if (!key) return '';
        if (!byId[key]) {
          byId[key] = { id: key, label: key, sub: '', tone: 'default' };
          participants.push(byId[key]);
        }
        return key;
      }
      const rawMsgs = Array.isArray(obj.messages) ? obj.messages : (Array.isArray(obj.steps) ? obj.steps : []);
      const messages = [];
      rawMsgs.forEach(function (m) {
        if (!m || typeof m !== 'object') return;
        const rawKind = String(m.kind || m.type || '').toLowerCase().trim();
        if (rawKind === 'ref') {
          messages.push({ from: '', to: '', label: String(m.label || m.text || 'ref').trim(), kind: 'ref', note: '', refTargets: Array.isArray(m.targets) ? m.targets.map(String) : [] });
          return;
        }
        const from = ensureParticipant(m.from != null ? m.from : m.source);
        const to = ensureParticipant(m.to != null ? m.to : m.target);
        if (!from || !to) return;
        const kind = rawKind === 'return' || rawKind === 'reply' || m.dashed ? 'return'
          : (rawKind === 'async' ? 'async' : 'sync');
        messages.push({
          from: from,
          to: to,
          label: String(m.label != null ? m.label : (m.text || '')).trim(),
          kind: kind,
          note: m.note ? String(m.note).trim() : ''
        });
      });
      const fragments = (Array.isArray(obj.fragments) ? obj.fragments : []).map(function (f) {
        if (!f || typeof f !== 'object') return null;
        return {
          kind: String(f.kind || f.operator || 'alt').toLowerCase().trim(),
          guard: String(f.guard || f.label || '').trim(),
          startIdx: Math.max(0, Number(f.startIdx != null ? f.startIdx : (f.from != null ? f.from : 0))),
          endIdx: Math.max(0, Number(f.endIdx != null ? f.endIdx : (f.to != null ? f.to : messages.length - 1))),
          sections: Array.isArray(f.sections) ? f.sections.map(function (sec) {
            return { idx: Number(sec.idx || 0), guard: String(sec.guard || sec.label || '').trim() };
          }) : []
        };
      }).filter(Boolean);
      return {
        type: 'sequence',
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        participants: participants,
        messages: messages,
        fragments: fragments
      };
    }
    if (type === 'class') {
      const classes = [];
      const byId = Object.create(null);
      (Array.isArray(obj.classes) ? obj.classes : []).forEach(function (c, idx) {
        if (!c || typeof c !== 'object') return;
        const id = String(c.id != null ? c.id : (c.name || ('c' + idx))).trim() || ('c' + idx);
        const name = String(c.name != null ? c.name : (c.label || c.title || id)).trim() || id;
        const stereo = String(c.stereotype || c.kind || '').trim().replace(/^«|»$/g, '').replace(/^<<|>>$/g, '');
        const fields = Array.isArray(c.fields) ? c.fields.filter(function (v) { return v != null && String(v).trim() !== ''; }).map(String)
          : (Array.isArray(c.attributes) ? c.attributes.filter(function (v) { return v != null && String(v).trim() !== ''; }).map(String) : []);
        const methods = Array.isArray(c.methods) ? c.methods.filter(function (v) { return v != null && String(v).trim() !== ''; }).map(String) : [];
        if (!byId[id]) {
          byId[id] = {
            id: id,
            name: name,
            stereotype: stereo,
            fields: fields,
            methods: methods,
            tone: normalizeTone(c.tone),
            instance: Boolean(c.instance || rawType === 'object'),
            abstract: Boolean(c.abstract || stereo.toLowerCase() === 'abstract'),
            isNote: Boolean(c.isNote || c.kind === 'note')
          };
          classes.push(byId[id]);
        }
      });
      function ensureClass(raw) {
        const key = String(raw || '').trim();
        if (!key) return '';
        if (!byId[key]) {
          byId[key] = { id: key, name: key, stereotype: '', fields: [], methods: [], tone: 'default' };
          classes.push(byId[key]);
        }
        return key;
      }
      const rawRels = Array.isArray(obj.relations) ? obj.relations : (Array.isArray(obj.edges) ? obj.edges : []);
      const relations = [];
      rawRels.forEach(function (r) {
        if (!r || typeof r !== 'object') return;
        const from = ensureClass(r.from != null ? r.from : r.source);
        const to = ensureClass(r.to != null ? r.to : r.target);
        if (!from || !to || from === to) return;
        const rawKind = String(r.kind || r.type || 'association').toLowerCase().trim();
        const kind = (rawKind === 'extends' || rawKind === 'inherits' || rawKind === 'inheritance') ? 'extends'
          : (rawKind === 'implements' || rawKind === 'realization') ? 'implements'
            : (rawKind === 'composition' || rawKind === 'composed') ? 'composition'
              : (rawKind === 'aggregation' || rawKind === 'aggregates') ? 'aggregation'
                : (rawKind === 'uses' || rawKind === 'dependency' || rawKind === 'depends') ? 'uses'
                  : (rawKind === 'assoc' || rawKind === 'note') ? 'assoc'
                    : (rawKind === 'navigable' ? 'navigable' : 'association');
        relations.push({
          from: from,
          to: to,
          kind: kind,
          label: String(r.label || '').trim(),
          multiplicity: String(r.multiplicity || '').trim(),
          fromCard: String(r.fromCard || r.sourceMultiplicity || '').trim(),
          toCard: String(r.toCard || r.targetMultiplicity || '').trim()
        });
      });
      return {
        type: 'class',
        dir: normalizeDirection(obj.dir || obj.direction || 'TB'),
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        classes: classes,
        relations: relations
      };
    }
    if (type === 'memory') {
      const stack = (Array.isArray(obj.stack) ? obj.stack : []).map(function (f, idx) {
        if (!f || typeof f !== 'object') return null;
        const vars = (Array.isArray(f.vars) ? f.vars : (Array.isArray(f.variables) ? f.variables : [])).map(function (v) {
          if (!v || typeof v !== 'object') return null;
          return {
            name: String(v.name || v.label || '').trim(),
            type: String(v.type || '').trim(),
            value: v.value != null ? String(v.value) : '',
            ref: v.ref != null ? String(v.ref).trim() : '',
            tone: normalizeTone(v.tone)
          };
        }).filter(function (v) { return v && v.name; });
        return {
          frame: String(f.frame || f.label || f.name || ('frame ' + (idx + 1))).trim(),
          tone: normalizeTone(f.tone || 'accent'),
          vars: vars
        };
      }).filter(Boolean);
      const heap = (Array.isArray(obj.heap) ? obj.heap : []).map(function (h, idx) {
        if (!h || typeof h !== 'object') return null;
        const fields = (Array.isArray(h.fields) ? h.fields : []).map(function (fld) {
          if (typeof fld === 'string') return { name: fld, value: '', ref: '' };
          if (!fld || typeof fld !== 'object') return null;
          return {
            name: String(fld.name || fld.label || '').trim(),
            value: fld.value != null ? String(fld.value) : '',
            ref: fld.ref != null ? String(fld.ref).trim() : ''
          };
        }).filter(function (fld) { return fld && fld.name; });
        const cells = Array.isArray(h.cells) ? h.cells.map(function (c) {
          if (c && typeof c === 'object') {
            return { value: c.value != null ? String(c.value) : '', ref: c.ref != null ? String(c.ref).trim() : '' };
          }
          return { value: String(c == null ? '' : c), ref: '' };
        }) : [];
        return {
          id: String(h.id != null ? h.id : ('obj' + idx)).trim(),
          type: String(h.type || h.label || h.name || 'Object').trim(),
          address: String(h.address || h.addr || '').trim(),
          tone: normalizeTone(h.tone || 'green'),
          fields: fields,
          cells: cells
        };
      }).filter(Boolean);
      return {
        type: 'memory',
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        stack: stack,
        heap: heap
      };
    }
    if (type === 'state') {
      const states = [];
      const byId = Object.create(null);
      (Array.isArray(obj.states) ? obj.states : []).forEach(function (s, idx) {
        if (typeof s === 'string' && s.trim()) s = { id: s.trim(), label: s.trim() };
        if (!s || typeof s !== 'object') return;
        const id = String(s.id != null ? s.id : (s.label || ('s' + idx))).trim() || ('s' + idx);
        const label = String(s.label != null ? s.label : (s.name || id)).trim() || id;
        const sub = String(s.sublabel || s.sub || s.description || '').trim();
        if (!byId[id]) {
          byId[id] = {
            id: id,
            label: label,
            sub: sub,
            internals: Array.isArray(s.internals) ? s.internals.filter(Boolean).map(String) : [],
            kind: String(s.kind || 'state').toLowerCase().trim(),
            initial: Boolean(s.initial || s.start),
            final: Boolean(s.final || s.end || s.terminal),
            tone: normalizeTone(s.tone)
          };
          states.push(byId[id]);
        }
      });
      function ensureState(raw) {
        const key = String(raw || '').trim();
        if (!key) return '';
        if (!byId[key]) {
          byId[key] = { id: key, label: key, sub: '', initial: false, final: false, tone: 'default' };
          states.push(byId[key]);
        }
        return key;
      }
      const rawTrans = Array.isArray(obj.transitions) ? obj.transitions : (Array.isArray(obj.edges) ? obj.edges : []);
      const transitions = [];
      rawTrans.forEach(function (t) {
        if (!t || typeof t !== 'object') return;
        const from = ensureState(t.from != null ? t.from : t.source);
        const to = ensureState(t.to != null ? t.to : t.target);
        if (!from || !to) return;
        transitions.push({
          from: from,
          to: to,
          label: String(t.label != null ? t.label : (t.event || t.text || '')).trim(),
          dashed: Boolean(t.dashed)
        });
      });
      const groups = (Array.isArray(obj.groups) ? obj.groups : []).map(function (g, idx) {
        if (!g || typeof g !== 'object' || !Array.isArray(g.states)) return null;
        return {
          id: String(g.id || ('sg' + idx)),
          label: String(g.label || g.title || '').trim(),
          tone: normalizeTone(g.tone || 'muted'),
          states: g.states.map(String).filter(function (sid) { return Boolean(byId[sid]); })
        };
      }).filter(function (g) { return g && g.states.length; });
      return {
        type: 'state',
        dir: normalizeDirection(obj.dir || obj.direction || 'LR'),
        title: obj.title ? String(obj.title) : '',
        caption: obj.caption ? String(obj.caption) : '',
        states: states,
        transitions: transitions,
        groups: groups
      };
    }
    const nodes = [];
    const nodeById = Object.create(null);
    const nodeIdByLabel = Object.create(null);

    function registerNode(n, idx) {
      if (typeof n === 'string' && n.trim()) {
        n = { id: n.trim(), label: n.trim() };
      }
      if (!n || typeof n !== 'object') return;
      const rawId = n.id != null ? n.id : (n.key != null ? n.key : ('n' + idx));
      const id = String(rawId).trim() || ('n' + idx);
      const rawLabel = n.label != null ? n.label : (n.title != null ? n.title : (n.name != null ? n.name : (n.text != null ? n.text : id)));
      const label = String(rawLabel).trim() || id;
      const rawSub = n.sub != null ? n.sub : (n.sublabel != null ? n.sublabel : (n.subtitle != null ? n.subtitle : (n.description != null ? n.description : n.desc)));
      const rawItems = Array.isArray(n.items)
        ? n.items.filter(function (v) { return v != null && String(v).trim() !== ''; }).map(String)
        : (typeof n.items === 'string' && n.items.trim() ? [n.items.trim()] : []);
      const normalized = {
        id: id,
        label: label,
        sub: normalizeSubList(rawSub),
        items: rawItems,
        note: n.note ? String(n.note) : '',
        tone: normalizeTone(n.tone),
        shape: normalizeShape(n.shape),
        pos: normalizeGridPos(n.pos)
      };
      if (!nodeById[id]) {
        nodeById[id] = normalized;
        nodeIdByLabel[label.toLowerCase()] = id;
        nodes.push(normalized);
      }
    }

    if (Array.isArray(obj.nodes)) {
      obj.nodes.forEach(registerNode);
    } else if (obj.nodes && typeof obj.nodes === 'object') {
      Object.keys(obj.nodes).forEach(function (k, idx) {
        const val = obj.nodes[k];
        if (val && typeof val === 'object') {
          registerNode(Object.assign({ id: k }, val), idx);
        } else {
          registerNode({ id: k, label: String(val || k) }, idx);
        }
      });
    }

    function resolveEndpoint(raw) {
      const key = raw != null ? String(raw).trim() : '';
      if (!key) return '';
      if (nodeById[key]) return key;
      const byLabel = nodeIdByLabel[key.toLowerCase()];
      if (byLabel) return byLabel;
      registerNode({ id: key, label: key }, nodes.length);
      return key;
    }

    const rawEdges = Array.isArray(obj.edges) ? obj.edges
      : (Array.isArray(obj.links) ? obj.links
        : (Array.isArray(obj.connections) ? obj.connections : []));

    const edges = [];
    rawEdges.forEach(function (e) {
      if (!e || typeof e !== 'object') return;
      const rawFrom = e.from != null ? e.from : (e.source != null ? e.source : (e.src != null ? e.src : e.start));
      const rawTo = e.to != null ? e.to : (e.target != null ? e.target : (e.dst != null ? e.dst : e.end));
      const from = resolveEndpoint(rawFrom);
      const to = resolveEndpoint(rawTo);
      if (!from || !to || from === to) return;
      edges.push({
        from: from,
        to: to,
        label: e.label != null ? String(e.label) : (e.text != null ? String(e.text) : ''),
        reverseLabel: e.reverseLabel != null ? String(e.reverseLabel) : '',
        bidirectional: Boolean(e.bidirectional),
        dashed: Boolean(e.dashed),
        undirected: Boolean(e.undirected)
      });
    });

    const groups = (Array.isArray(obj.groups) ? obj.groups : []).map(function (g, idx) {
      if (!g || typeof g !== 'object' || !Array.isArray(g.nodes)) return null;
      const memberIds = g.nodes.map(function (nid) { return String(nid || '').trim(); }).filter(function (nid) { return Boolean(nodeById[nid]); });
      if (!memberIds.length) return null;
      return {
        id: String(g.id || ('grp' + idx)),
        label: String(g.label || g.title || '').trim(),
        nodes: memberIds,
        tone: normalizeTone(g.tone || 'muted')
      };
    }).filter(Boolean);

    return {
      type: 'flow',
      dir: normalizeDirection(obj.dir || obj.direction || obj.orientation || obj.rankdir || 'LR'),
      title: obj.title ? String(obj.title) : '',
      caption: obj.caption ? String(obj.caption) : '',
      nodes: nodes,
      edges: edges,
      groups: groups
    };
  }

  /* ------------------------------------------------------------------------
     2. Shared SVG Helpers
     ------------------------------------------------------------------------ */

  function validateSpec(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { valid: false, reason: 'Objet JSON attendu.' };
    }
    const rawType = String(obj.type || '').toLowerCase().trim();
    const type = (rawType === 'use-case' ? 'usecase' : (rawType === 'object' ? 'class' : rawType)) || (
      Array.isArray(obj.actors) || Array.isArray(obj.usecases) ? 'usecase'
        : Array.isArray(obj.packages) ? 'package'
          : (Array.isArray(obj.lanes) || Array.isArray(obj.actions)) ? 'activity'
            : Array.isArray(obj.participants) ? 'sequence'
              : Array.isArray(obj.classes) ? 'class'
                : (Array.isArray(obj.stack) || Array.isArray(obj.heap)) ? 'memory'
                  : Array.isArray(obj.states) ? 'state'
                    : Array.isArray(obj.boxes) ? 'nested'
                      : 'flow'
    );
    if (type === 'usecase') {
      if (!Array.isArray(obj.usecases) || !obj.usecases.length) return { valid: false, reason: 'Champ "usecases" manquant ou vide.' };
      return { valid: true };
    }
    if (type === 'package') {
      if (!Array.isArray(obj.packages) || !obj.packages.length) return { valid: false, reason: 'Champ "packages" manquant ou vide.' };
      return { valid: true };
    }
    if (type === 'activity') {
      const nodes = Array.isArray(obj.nodes) ? obj.nodes : (Array.isArray(obj.actions) ? obj.actions : null);
      if (!nodes || !nodes.length) return { valid: false, reason: 'Champ "nodes" ou "actions" manquant ou vide.' };
      return { valid: true };
    }
    if (type === 'nested') {
      const boxes = Array.isArray(obj.boxes) ? obj.boxes : (obj.root ? [obj.root] : null);
      if (!boxes || !boxes.length) return { valid: false, reason: 'Champ "boxes" manquant ou vide.' };
      return { valid: true };
    }
    if (type === 'tree') {
      const items = Array.isArray(obj.items) ? obj.items : (obj.root ? [obj.root] : null);
      if (!items || !items.length) return { valid: false, reason: 'Champ "items" manquant ou vide.' };
      return { valid: true };
    }
    if (type === 'sequence') {
      if (!Array.isArray(obj.participants) || !obj.participants.length) {
        return { valid: false, reason: 'Champ "participants" manquant ou vide.' };
      }
      if (!Array.isArray(obj.messages) && !Array.isArray(obj.steps)) {
        return { valid: false, reason: 'Champ "messages" manquant.' };
      }
      return { valid: true };
    }
    if (type === 'class') {
      if (!Array.isArray(obj.classes) || !obj.classes.length) {
        return { valid: false, reason: 'Champ "classes" manquant ou vide.' };
      }
      return { valid: true };
    }
    if (type === 'memory') {
      const hasStack = Array.isArray(obj.stack) && obj.stack.length > 0;
      const hasHeap = Array.isArray(obj.heap) && obj.heap.length > 0;
      if (!hasStack && !hasHeap) {
        return { valid: false, reason: 'Champs "stack" ou "heap" manquants.' };
      }
      return { valid: true };
    }
    if (type === 'state') {
      if (!Array.isArray(obj.states) || !obj.states.length) {
        return { valid: false, reason: 'Champ "states" manquant ou vide.' };
      }
      return { valid: true };
    }
    const rawDir = obj.direction != null ? obj.direction : (obj.dir != null ? obj.dir : (obj.orientation != null ? obj.orientation : obj.rankdir));
    if (rawDir != null && typeof rawDir !== 'string') {
      return { valid: false, reason: 'Champ "direction" invalide.' };
    }
    const hasNodesArray = Array.isArray(obj.nodes) && obj.nodes.length > 0;
    const hasNodesMap = Boolean(obj.nodes && typeof obj.nodes === 'object' && !Array.isArray(obj.nodes) && Object.keys(obj.nodes).length > 0);
    if (!hasNodesArray && !hasNodesMap) {
      return { valid: false, reason: 'Champ "nodes" manquant ou vide.' };
    }
    const rawEdges = obj.edges != null ? obj.edges : (obj.links != null ? obj.links : obj.connections);
    if (rawEdges != null && !Array.isArray(rawEdges)) {
      return { valid: false, reason: 'Champ "edges" doit être un tableau.' };
    }
    return { valid: true };
  }

  function makeDefs(uid) {
    return (
      '<defs>' +
        '<marker id="' + uid + '-arrow" viewBox="0 0 10 8" refX="8.5" refY="4" markerWidth="7.5" markerHeight="6.5" orient="auto-start-reverse">' +
          '<path d="M 0.5 0.8 L 8.8 4 L 0.5 7.2 z" class="dg-arrow-head"/>' +
        '</marker>' +
        '<marker id="' + uid + '-arrow-accent" viewBox="0 0 10 8" refX="8.5" refY="4" markerWidth="7.5" markerHeight="6.5" orient="auto-start-reverse">' +
          '<path d="M 0.5 0.8 L 8.8 4 L 0.5 7.2 z" class="dg-arrow-head dg-arrow-accent"/>' +
        '</marker>' +
        '<marker id="' + uid + '-arrow-open" viewBox="0 0 10 8" refX="8.2" refY="4" markerWidth="8" markerHeight="7" orient="auto-start-reverse">' +
          '<path d="M 1 1 L 8.4 4 L 1 7" class="dg-arrow-open"/>' +
        '</marker>' +
        '<marker id="' + uid + '-triangle-hollow" viewBox="0 0 12 10" refX="10.5" refY="5" markerWidth="10" markerHeight="8.5" orient="auto-start-reverse">' +
          '<path d="M 1 1.2 L 10.5 5 L 1 8.8 z" class="dg-marker-hollow"/>' +
        '</marker>' +
        '<marker id="' + uid + '-diamond-filled" viewBox="0 0 14 10" refX="1" refY="5" markerWidth="11" markerHeight="8" orient="auto">' +
          '<path d="M 1 5 L 7 1.2 L 13 5 L 7 8.8 z" class="dg-arrow-head"/>' +
        '</marker>' +
        '<marker id="' + uid + '-diamond-hollow" viewBox="0 0 14 10" refX="1" refY="5" markerWidth="11" markerHeight="8" orient="auto">' +
          '<path d="M 1 5 L 7 1.2 L 13 5 L 7 8.8 z" class="dg-marker-hollow"/>' +
        '</marker>' +
      '</defs>'
    );
  }

  const PILL_MAX_CHARS_PER_LINE = 24;
  const PILL_MAX_LINES = 2;

  function wrapPillLines(text) {
    const label = String(text || '').replace(/\s+/g, ' ').trim();
    if (!label) return { lines: [], truncated: false, full: '' };
    if (label.length <= PILL_MAX_CHARS_PER_LINE) {
      return { lines: [label], truncated: false, full: label };
    }
    const words = label.split(' ');
    const lines = [];
    let current = '';
    let truncated = false;

    for (let i = 0; i < words.length; i++) {
      let word = words[i];
      if (word.length > PILL_MAX_CHARS_PER_LINE) {
        if (current) {
          lines.push(current);
          current = '';
          if (lines.length >= PILL_MAX_LINES) {
            truncated = true;
            break;
          }
        }
        word = word.slice(0, PILL_MAX_CHARS_PER_LINE - 1) + '…';
        truncated = true;
      }
      const candidate = current ? (current + ' ' + word) : word;
      if (candidate.length <= PILL_MAX_CHARS_PER_LINE) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (lines.length >= PILL_MAX_LINES) {
          truncated = true;
          current = '';
          break;
        }
        current = word;
      }
    }
    if (current && lines.length < PILL_MAX_LINES) {
      lines.push(current);
    } else if (current) {
      truncated = true;
    }
    if (truncated && lines.length) {
      const last = lines[lines.length - 1];
      if (!last.endsWith('…')) {
        lines[lines.length - 1] = last.slice(0, Math.max(1, PILL_MAX_CHARS_PER_LINE - 1)).replace(/\s+$/, '') + '…';
      }
    }
    return { lines: lines, truncated: truncated, full: label };
  }

  function measurePill(text) {
    const wrapped = wrapPillLines(text);
    if (!wrapped.lines.length) return { w: 0, h: 0, lines: [], truncated: false, full: '' };
    const fontSize = 11;
    let maxTextW = 0;
    for (let i = 0; i < wrapped.lines.length; i++) {
      const lw = measureText(wrapped.lines[i], fontSize, true, false);
      if (lw > maxTextW) maxTextW = lw;
    }
    const padX = 8;
    const lineH = 13.5;
    const w = Math.max(24, maxTextW + padX * 2);
    const h = wrapped.lines.length === 1 ? 20 : Math.ceil(wrapped.lines.length * lineH + 8);
    return { w: w, h: h, lines: wrapped.lines, truncated: wrapped.truncated, full: wrapped.full };
  }

  function renderPill(cx, cy, text, bounds) {
    const m = measurePill(text);
    if (!m.lines.length) return '';
    const w = m.w;
    const h = m.h;
    const x = Math.round(cx - w / 2);
    const y = Math.round(cy - h / 2);

    if (bounds) {
      bounds.expand(x, y, x + w, y + h);
    }

    const titleTag = '<title>' + escapeXml(m.full) + '</title>';
    let textHtml = '';
    if (m.lines.length === 1) {
      textHtml = '<text x="' + Math.round(cx) + '" y="' + Math.round(cy + 3.5) + '" text-anchor="middle" class="dg-pill-text">' +
        escapeXml(m.lines[0]) +
      '</text>';
    } else {
      const lineH = 13.5;
      const firstY = cy - ((m.lines.length - 1) * lineH) / 2 + 3.5;
      for (let i = 0; i < m.lines.length; i++) {
        textHtml += '<text x="' + Math.round(cx) + '" y="' + Math.round(firstY + i * lineH) + '" text-anchor="middle" class="dg-pill-text">' +
          escapeXml(m.lines[i]) +
        '</text>';
      }
    }

    return (
      '<g class="dg-pill">' +
        titleTag +
        '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" class="dg-pill-bg"/>' +
        textHtml +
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
    if (!isFinite(bounds.minX) || !isFinite(bounds.maxX) || !isFinite(bounds.minY) || !isFinite(bounds.maxY)) {
      return '';
    }
    const vx = Math.floor(bounds.minX - pad);
    const vy = Math.floor(bounds.minY - pad);
    const vw = Math.ceil((bounds.maxX - bounds.minX) + pad * 2);
    const vh = Math.ceil((bounds.maxY - bounds.minY) + pad * 2);
    if (!isFinite(vw) || !isFinite(vh) || vw <= 0 || vh <= 0) {
      return '';
    }
    const minW = Math.round(vw * MIN_READABLE_SCALE);
    const labelAttr = ariaLabel ? ' aria-label="' + escapeXml(ariaLabel) + '"' : '';

    return (
      '<svg class="diagram-svg" xmlns="http://www.w3.org/2000/svg" role="img"' + labelAttr +
      ' viewBox="' + vx + ' ' + vy + ' ' + vw + ' ' + vh + '"' +
      ' width="' + vw + '" height="' + vh + '"' +
      ' style="--dg-w:' + vw + 'px;--dg-min-w:' + minW + 'px;aspect-ratio:' + vw + '/' + vh + ';">' +
        innerHtml +
      '</svg>'
    );
  }

  /* ------------------------------------------------------------------------
     3. Flow / Graph Renderer (LR & TB)
     ------------------------------------------------------------------------ */

  function wrapNodeLines(text, maxChars, maxLines) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxChars) return [clean];
    const words = clean.split(' ');
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const candidate = current ? (current + ' ' + word) : word;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (maxLines && lines.length >= maxLines) {
          const last = lines[lines.length - 1];
          if (!last.endsWith('…')) {
            lines[lines.length - 1] = last.slice(0, Math.max(1, maxChars - 1)).replace(/\s+$/, '') + '…';
          }
          return lines;
        }
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function sizeFlowNode(node) {
    const padX = 18; // compact horizontal padding
    const padY = 12; // compact vertical padding
    const titleSize = 13.5;
    const subSize = 11.5;
    const itemSize = 12;
    const titleLineH = 19;
    const subLineH = 17;
    const itemLineH = 21;

    const titleLines = wrapNodeLines(node.label, 24, 3);
    const subLines = [];
    for (let i = 0; i < node.sub.length; i++) {
      wrapNodeLines(node.sub[i], 30, 2).forEach(function (ln) { subLines.push(ln); });
    }
    const itemLines = [];
    for (let i = 0; i < node.items.length; i++) {
      const wrapped = wrapNodeLines(node.items[i], 28, 2);
      wrapped.forEach(function (ln, li) {
        itemLines.push({ text: ln, isBullet: li === 0 });
      });
    }

    let maxW = 0;
    titleLines.forEach(function (ln) {
      const w = measureText(ln, titleSize, false, true);
      if (w > maxW) maxW = w;
    });
    subLines.forEach(function (ln) {
      const w = measureText(ln, subSize, true, false);
      if (w > maxW) maxW = w;
    });
    itemLines.forEach(function (it) {
      const w = measureText(it.text, itemSize, true, false) + 18;
      if (w > maxW) maxW = w;
    });

    let width = Math.max(124, Math.ceil(maxW + padX * 2));

    let height = padY * 2 + Math.max(1, titleLines.length) * titleLineH;
    if (subLines.length) {
      height += 6 + subLines.length * subLineH;
    }
    if (itemLines.length) {
      height += 14 + itemLines.length * itemLineH; // divider + bullets
    }

    const shape = node.shape || 'rect';
    let topOffset = 0;
    if (shape === 'diamond') {
      width = Math.max(150, Math.ceil(width * 1.32));
      height = Math.max(76, Math.ceil(height * 1.42));
    } else if (shape === 'database') {
      topOffset = 10;
      height += 20;
    } else if (shape === 'circle') {
      const side = Math.max(82, Math.min(148, Math.ceil(Math.max(width, height) * 0.92)));
      width = side;
      height = side;
    } else if (shape === 'pill') {
      width = Math.max(130, width + 16);
    }

    return {
      w: width,
      h: Math.ceil(height),
      padX: padX,
      padY: padY,
      topOffset: topOffset,
      titleLineH: titleLineH,
      subLineH: subLineH,
      itemLineH: itemLineH,
      titleLines: titleLines.length ? titleLines : [String(node.label || node.id)],
      subLines: subLines,
      itemLines: itemLines
    };
  }

  // Boîte englobante (nœuds uniquement) d'une disposition, avec marge de 24px de chaque côté.
  function layoutExtent(layout) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    Object.keys(layout.byId).forEach(function (id) {
      const n = layout.byId[id];
      if (n.x < x1) x1 = n.x;
      if (n.y < y1) y1 = n.y;
      if (n.x + n.w > x2) x2 = n.x + n.w;
      if (n.y + n.h > y2) y2 = n.y + n.h;
    });
    if (!isFinite(x1)) return { vw: 0, vh: 0 };
    return { vw: Math.ceil(x2 - x1 + 48), vh: Math.ceil(y2 - y1 + 48) };
  }

  // Pénalité d'ajustement à l'écran : dépassement vertical, largeur excessive, aspect trop "vertical".
  function viewportPenalty(ext) {
    let p = Math.max(0, ext.vh - TARGET_MAX_HEIGHT) * 1.0;
    p += Math.max(0, ext.vw - 1100) * 0.7;
    if (ext.vh > ext.vw * 1.25) p += (ext.vh - ext.vw * 1.25) * 0.5;
    return p;
  }

  // Pliage en serpentin sur 2 lignes pour une chaîne linéaire trop large (LR) afin d'éviter le défilement horizontal.
  function layoutFlowSnake(spec, base) {
    if (!base.isLR || !base.layers || base.layers.length < 4 || base.layers.length > 8) return null;
    if (spec.nodes.some(function (n) { return n.group || n.note; })) return null;
    if (base.layers.some(function (g) { return g.length !== 1; })) return null;
    const seq = base.layers.map(function (g) { return g[0]; });
    const indexById = Object.create(null);
    seq.forEach(function (info, i) { indexById[info.node.id] = i; });
    for (let i = 0; i < spec.edges.length; i++) {
      const e = spec.edges[i];
      const u = indexById[e.from];
      const v = indexById[e.to];
      if (u === undefined || v === undefined || v !== u + 1) return null;
    }

    const topCount = Math.ceil(seq.length / 2);
    const cols = topCount;
    const colWidths = [];
    for (let c = 0; c < cols; c++) colWidths.push(0);

    // Ligne 0 : 0..topCount-1 (gauche -> droite) ; Ligne 1 : topCount..n-1 (droite -> gauche)
    const placement = seq.map(function (info, i) {
      if (i < topCount) return { row: 0, col: i, info: info };
      return { row: 1, col: topCount - 1 - (i - topCount), info: info };
    });
    placement.forEach(function (p) {
      if (p.info.w > colWidths[p.col]) colWidths[p.col] = p.info.w;
    });

    const colGaps = [];
    for (let c = 0; c < cols - 1; c++) {
      let maxLabelW = 0;
      spec.edges.forEach(function (e) {
        const pu = placement[indexById[e.from]];
        const pv = placement[indexById[e.to]];
        if (pu.row === pv.row && Math.min(pu.col, pv.col) === c && Math.max(pu.col, pv.col) === c + 1) {
          const p = measurePill(e.label);
          if (p.w > maxLabelW) maxLabelW = p.w;
        }
      });
      colGaps.push(Math.max(72, maxLabelW ? maxLabelW + 40 : 72));
    }

    let turnLabelH = 0;
    spec.edges.forEach(function (e) {
      const pu = placement[indexById[e.from]];
      const pv = placement[indexById[e.to]];
      if (pu.row !== pv.row) {
        const p = measurePill(e.label);
        if (p.h > turnLabelH) turnLabelH = p.h;
      }
    });
    const rowGap = Math.max(64, turnLabelH ? turnLabelH + 40 : 64);

    let row0H = 0;
    let row1H = 0;
    placement.forEach(function (p) {
      if (p.row === 0 && p.info.h > row0H) row0H = p.info.h;
      if (p.row === 1 && p.info.h > row1H) row1H = p.info.h;
    });

    const colX = [];
    let cx = 0;
    for (let c = 0; c < cols; c++) {
      colX.push(cx);
      cx += colWidths[c] + (c < cols - 1 ? colGaps[c] : 0);
    }

    const byId = Object.create(null);
    const newLayers = [];
    for (let c = 0; c < cols; c++) newLayers.push([]);

    placement.forEach(function (p) {
      const clone = Object.assign({}, p.info);
      clone.layer = p.col;
      clone.x = colX[p.col] + Math.round((colWidths[p.col] - clone.w) / 2);
      clone.y = p.row === 0
        ? Math.round((row0H - clone.h) / 2)
        : row0H + rowGap + Math.round((row1H - clone.h) / 2);
      byId[clone.node.id] = clone;
      newLayers[p.col].push(clone);
    });

    return {
      isLR: true,
      byId: byId,
      layers: newLayers,
      backEdges: Object.create(null)
    };
  }

  // Choix d'orientation : chaîne linéaire TB -> LR (et serpentin 2 lignes si trop large) ;
  // ne transforme jamais un LR en colonne verticale étroite.
  function layoutFlow(spec) {
    const base = layoutFlowDir(spec);
    if (!spec.nodes || spec.nodes.length < 3 || spec.dirLocked) return base;
    if (spec.nodes.some(function (n) { return n.pos; })) return base;

    let maxLayerWidth = 0;
    base.layers.forEach(function (g) { if (g.length > maxLayerWidth) maxLayerWidth = g.length; });

    let chosen = base;
    if (!base.isLR) {
      const lr = layoutFlowDir(Object.assign({}, spec, { dir: 'LR' }));
      const baseExt = layoutExtent(base);
      const lrExt = layoutExtent(lr);
      if (base.layers.length >= 4 && maxLayerWidth <= 2) {
        chosen = lr;
      } else if (baseExt.vh > TARGET_MAX_HEIGHT && baseExt.vh > baseExt.vw * 1.25) {
        chosen = viewportPenalty(lrExt) <= viewportPenalty(baseExt) ? lr : base;
      } else if (viewportPenalty(lrExt) + 40 < viewportPenalty(baseExt)) {
        chosen = lr;
      }
    }

    if (chosen.isLR) {
      const ext = layoutExtent(chosen);
      if (ext.vw > 940) {
        const snake = layoutFlowSnake(spec, chosen);
        if (snake) {
          const sExt = layoutExtent(snake);
          if (sExt.vh <= TARGET_MAX_HEIGHT && sExt.vw < ext.vw) return snake;
        }
      }
    }
    return chosen;
  }

  function layoutFlowDir(spec) {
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
        dim: dim,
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

    // Map each node to its group (if any) so siblings in the same group stay contiguous
    const nodeGroupId = Object.create(null);
    if (Array.isArray(spec.groups)) {
      spec.groups.forEach(function (g) {
        (g.nodes || []).forEach(function (nid) {
          if (!nodeGroupId[nid]) nodeGroupId[nid] = g.id;
        });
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
    } else if (Array.isArray(spec.groups) && spec.groups.length) {
      // Cluster siblings by groupId within each layer so unrelated nodes never fall inside a group box
      layers.forEach(function (group) {
        const clusterOrder = Object.create(null);
        let nextCluster = 0;
        group.forEach(function (info, idx) {
          const gid = nodeGroupId[info.node.id];
          const key = gid ? ('g:' + gid) : ('u:' + idx);
          if (clusterOrder[key] == null) clusterOrder[key] = nextCluster++;
          info._clusterRank = clusterOrder[key];
          info._origLayerIdx = idx;
        });
        group.sort(function (a, b) {
          if (a._clusterRank !== b._clusterRank) return a._clusterRank - b._clusterRank;
          return a._origLayerIdx - b._origLayerIdx;
        });
      });
    }

    // Compute dynamic gaps between consecutive layers so edge label pills fit comfortably
    const layerGaps = [];
    for (let l = 0; l < layers.length - 1; l++) {
      let maxLabelW = 0;
      let maxLabelH = 0;
      let hasAnyLabel = false;
      edges.forEach(function (e, idx) {
        if (backEdges[idx]) return;
        const u = byId[e.from];
        const v = byId[e.to];
        if (u.layer === l && v.layer === l + 1) {
          if (e.label) {
            hasAnyLabel = true;
            const pm = measurePill(e.label);
            maxLabelW = Math.max(maxLabelW, pm.w + 4);
            maxLabelH = Math.max(maxLabelH, pm.h);
          }
          if (e.reverseLabel) {
            hasAnyLabel = true;
            const pm = measurePill(e.reverseLabel);
            maxLabelW = Math.max(maxLabelW, pm.w + 4);
            maxLabelH = Math.max(maxLabelH, pm.h);
          }
        }
      });
      if (isLR) {
        layerGaps.push(Math.max(72, hasAnyLabel ? maxLabelW + 44 : 72));
      } else {
        layerGaps.push(Math.max(64, hasAnyLabel ? maxLabelH + 44 : 64));
      }
    }

    // Guaranteed sibling spacing inside a layer (>= 36px), plus extra gap across group boundaries
    const siblingGap = isLR ? 28 : 32;
    const groupBoundaryGap = 16;

    function gapBetweenSiblings(prevInfo, nextInfo) {
      const g1 = nodeGroupId[prevInfo.node.id] || '';
      const g2 = nodeGroupId[nextInfo.node.id] || '';
      if (g1 !== g2 && (g1 || g2)) {
        return siblingGap + groupBoundaryGap;
      }
      return siblingGap;
    }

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
        if (idx > 0) total += gapBetweenSiblings(group[idx - 1], info);
      });
      return total;
    });

    const maxCross = layerCrossSizes.reduce(function (m, v) { return Math.max(m, v); }, 0);

    // Position nodes (centered along cross axis)
    let cursorMain = 0;
    layers.forEach(function (group, l) {
      const crossTotal = layerCrossSizes[l];
      let cursorCross = Math.round((maxCross - crossTotal) / 2);

      group.forEach(function (info, idx) {
        if (idx > 0) {
          cursorCross += gapBetweenSiblings(group[idx - 1], info);
        }
        if (isLR) {
          // Center narrower boxes inside their column
          info.x = cursorMain + Math.round((layerMainSizes[l] - info.w) / 2);
          info.y = cursorCross;
          cursorCross += info.h;
        } else {
          info.x = cursorCross;
          info.y = cursorMain + Math.round((layerMainSizes[l] - info.h) / 2);
          cursorCross += info.w;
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
    const dim = info.dim;
    const x = info.x;
    const y = info.y;
    const w = info.w;
    const h = info.h;

    bounds.expand(x, y, x + w, y + h);

    const shape = n.shape || 'rect';
    let svg = '<g class="dg-node dg-shape-' + shape + ' dg-tone-' + n.tone + '">';
    if (shape === 'pill') {
      const rx = Math.round(h / 2);
      svg += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" class="dg-box"/>';
    } else if (shape === 'diamond') {
      const mx = Math.round(x + w / 2);
      const my = Math.round(y + h / 2);
      svg += '<polygon points="' + mx + ',' + y + ' ' + (x + w) + ',' + my + ' ' + mx + ',' + (y + h) + ' ' + x + ',' + my + '" class="dg-box"/>';
    } else if (shape === 'database') {
      const ry = 10;
      const bodyTop = y + ry;
      const bodyBot = y + h - ry;
      const rx = Math.round(w / 2);
      const cxDb = Math.round(x + w / 2);
      svg += '<path d="M ' + x + ' ' + bodyTop + ' L ' + x + ' ' + bodyBot + ' A ' + rx + ' ' + ry + ' 0 0 0 ' + (x + w) + ' ' + bodyBot + ' L ' + (x + w) + ' ' + bodyTop + ' Z" class="dg-box"/>';
      svg += '<ellipse cx="' + cxDb + '" cy="' + bodyTop + '" rx="' + rx + '" ry="' + ry + '" class="dg-box dg-db-cap"/>';
    } else if (shape === 'circle') {
      const r = Math.round(Math.min(w, h) / 2);
      svg += '<circle cx="' + Math.round(x + w / 2) + '" cy="' + Math.round(y + h / 2) + '" r="' + r + '" class="dg-box"/>';
    } else if (shape === 'note') {
      const fold = 14;
      svg += '<path d="M ' + x + ' ' + y + ' L ' + (x + w - fold) + ' ' + y + ' L ' + (x + w) + ' ' + (y + fold) + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z" class="dg-box"/>';
      svg += '<path d="M ' + (x + w - fold) + ' ' + y + ' L ' + (x + w - fold) + ' ' + (y + fold) + ' L ' + (x + w) + ' ' + (y + fold) + '" class="dg-divider" fill="none"/>';
    } else {
      svg += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6" class="dg-box"/>';
    }

    const cx = Math.round(x + w / 2);
    let contentH = Math.max(1, dim.titleLines.length) * dim.titleLineH;
    if (dim.subLines.length) contentH += 6 + dim.subLines.length * dim.subLineH;
    if (dim.itemLines.length) contentH += 14 + dim.itemLines.length * dim.itemLineH;
    let ty = (shape === 'diamond' || shape === 'circle')
      ? Math.round(y + (h - contentH) / 2 + 14)
      : (y + dim.padY + (dim.topOffset || 0) + 13);

    // Wrapped title lines
    for (let i = 0; i < dim.titleLines.length; i++) {
      if (i > 0) ty += dim.titleLineH;
      svg += '<text x="' + cx + '" y="' + ty + '" text-anchor="middle" class="dg-title">' + escapeXml(dim.titleLines[i]) + '</text>';
    }

    // Wrapped subtitle lines
    if (dim.subLines.length) {
      ty += 6;
      for (let i = 0; i < dim.subLines.length; i++) {
        ty += dim.subLineH;
        svg += '<text x="' + cx + '" y="' + ty + '" text-anchor="middle" class="dg-sub">' + escapeXml(dim.subLines[i]) + '</text>';
      }
    }

    // Wrapped bullet items inside node
    if (dim.itemLines.length) {
      const sepY = ty + 10;
      svg += '<line x1="' + (x + 14) + '" y1="' + sepY + '" x2="' + (x + w - 14) + '" y2="' + sepY + '" class="dg-divider"/>';
      let iy = sepY + 18;
      for (let i = 0; i < dim.itemLines.length; i++) {
        const it = dim.itemLines[i];
        if (it.isBullet) {
          svg += '<circle cx="' + (x + dim.padX) + '" cy="' + (iy - 4) + '" r="2.2" class="dg-bullet-dot"/>';
        }
        svg += '<text x="' + (x + dim.padX + 10) + '" y="' + iy + '" text-anchor="start" class="dg-item">' + escapeXml(it.text) + '</text>';
        iy += dim.itemLineH;
      }
    }

    // Optional external side note (placed cleanly to the right of the node)
    if (n.note) {
      const nx = x + w + 16;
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

  function renderFlowEdge(e, idx, layout, uid, bounds, allNodes, parallelOffset, edgePaths, labelPills) {
    const u = layout.byId[e.from];
    const v = layout.byId[e.to];
    const isLR = layout.isLR;
    const isBack = Boolean(layout.backEdges[idx]);
    const pOff = parallelOffset || 0;

    const dashAttr = e.dashed ? ' stroke-dasharray="5 4"' : '';
    const arrowUrl = 'url(#' + uid + '-arrow)';

    // Helper to draw one cubic curve into bottom edge layer + optional pill into top label layer
    function drawSegment(x1, y1, cx1, cy1, cx2, cy2, x2, y2, startArrow, endArrow, labelText, pillDx, pillDy) {
      const mStart = startArrow ? ' marker-start="' + arrowUrl + '"' : '';
      const mEnd = endArrow ? ' marker-end="' + arrowUrl + '"' : '';
      const d = 'M ' + Math.round(x1) + ' ' + Math.round(y1) +
        ' C ' + Math.round(cx1) + ' ' + Math.round(cy1) +
        ', ' + Math.round(cx2) + ' ' + Math.round(cy2) +
        ', ' + Math.round(x2) + ' ' + Math.round(y2);

      bounds.expand(Math.min(x1, x2, cx1, cx2), Math.min(y1, y2, cy1, cy2),
                    Math.max(x1, x2, cx1, cx2), Math.max(y1, y2, cy1, cy2));

      edgePaths.push('<path d="' + d + '" class="dg-edge"' + dashAttr + mStart + mEnd + '/>');
      if (labelText) {
        const mx = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2 + (pillDx || 0);
        const my = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2 + (pillDy || 0);
        const pill = renderPill(mx, my, labelText, bounds);
        if (pill) labelPills.push(pill);
      }
    }

    // Same-layer edge (vertical in LR, horizontal in TB)
    if (u.layer === v.layer) {
      if (isLR) {
        const down = v.y > u.y;
        const x = clamp(Math.round(u.x + u.w / 2 + pOff), u.x + 16, u.x + u.w - 16);
        const y1 = down ? u.y + u.h : u.y;
        const y2 = down ? v.y : v.y + v.h;
        const midY = (y1 + y2) / 2;
        drawSegment(x, y1, x + pOff * 0.5, midY, x + pOff * 0.5, midY, x, y2, e.bidirectional, !e.undirected, e.label);
        return;
      } else {
        const right = v.x > u.x;
        const y = clamp(Math.round(u.y + u.h / 2 + pOff), u.y + 16, u.y + u.h - 16);
        const x1 = right ? u.x + u.w : u.x;
        const x2 = right ? v.x : v.x + v.w;
        const midX = (x1 + x2) / 2;
        drawSegment(x1, y, midX, y + pOff * 0.5, midX, y + pOff * 0.5, x2, y, e.bidirectional, !e.undirected, e.label);
        return;
      }
    }

    // Back-edge (cycle or right-to-left / bottom-to-top edge)
    if (isBack || v.layer < u.layer) {
      if (isLR) {
        const sameBand = Math.abs((u.y + u.h / 2) - (v.y + v.h / 2)) < Math.max(u.h, v.h) * 0.75;
        if (sameBand && u.layer === v.layer + 1 && u.x > v.x + v.w) {
          const x1 = u.x;
          const x2 = v.x + v.w;
          const y1 = clamp(u.y + u.h / 2 + pOff, u.y + 14, u.y + u.h - 14);
          const y2 = clamp(v.y + v.h / 2 + pOff, v.y + 14, v.y + v.h - 14);
          const dx = Math.max(24, (x1 - x2) * 0.45);
          drawSegment(x1, y1, x1 - dx, y1, x2 + dx, y2, x2, y2, e.bidirectional, !e.undirected, e.label);
          return;
        }
        let maxBottom = 0;
        allNodes.forEach(function (n) {
          if (n.y + n.h > maxBottom) maxBottom = n.y + n.h;
        });
        const arcY = maxBottom + 44 + Math.abs(pOff);
        const x1 = u.x + u.w / 2;
        const y1 = u.y + u.h;
        const x2 = v.x + v.w / 2;
        const y2 = v.y + v.h;
        drawSegment(x1, y1, x1, arcY, x2, arcY, x2, y2, e.bidirectional, !e.undirected, e.label);
        return;
      } else {
        if (u.layer === v.layer + 1 && Math.abs((u.x + u.w / 2) - (v.x + v.w / 2)) > 40) {
          const goingRight = (v.x + v.w / 2) > (u.x + u.w / 2);
          const x1 = goingRight ? u.x + u.w : u.x;
          const y1 = u.y + u.h / 2;
          const x2 = v.x + v.w / 2;
          const y2 = v.y + v.h;
          drawSegment(x1, y1, x2, y1, x2, y1, x2, y2, e.bidirectional, !e.undirected, e.label);
          return;
        }
        if (u.layer === v.layer + 1 && u.y > v.y + v.h) {
          const x1 = clamp(u.x + u.w / 2 + pOff, u.x + 18, u.x + u.w - 18);
          const y1 = u.y;
          const x2 = clamp(v.x + v.w / 2 + pOff, v.x + 18, v.x + v.w - 18);
          const y2 = v.y + v.h;
          const dy = Math.max(24, (y1 - y2) * 0.48);
          const pillDx = pOff ? (pOff > 0 ? 18 : -18) : 0;
          drawSegment(x1, y1, x1, y1 - dy, x2, y2 + dy, x2, y2, e.bidirectional, !e.undirected, e.label, pillDx, 0);
          return;
        }
        const goRight = (u.x + u.w / 2) >= (v.x + v.w / 2);
        if (goRight) {
          const x1 = u.x + u.w;
          const y1 = u.y + u.h / 2;
          const x2 = v.x + v.w;
          const y2 = v.y + v.h / 2;
          const bulge = Math.max(x1, x2) + 54 + Math.abs(pOff);
          drawSegment(x1, y1, bulge, y1, bulge, y2, x2, y2, e.bidirectional, !e.undirected, e.label);
        } else {
          const x1 = u.x;
          const y1 = u.y + u.h / 2;
          const x2 = v.x;
          const y2 = v.y + v.h / 2;
          const bulge = Math.min(x1, x2) - 54 - Math.abs(pOff);
          drawSegment(x1, y1, bulge, y1, bulge, y2, x2, y2, e.bidirectional, !e.undirected, e.label);
        }
        return;
      }
    }

    // Forward edge
    if (isLR) {
      const x1 = u.x + u.w;
      const x2 = v.x;
      const uMidY = u.y + u.h / 2;
      const targetY = clamp(uMidY, v.y + 22, v.y + v.h - 22);
      const dx = Math.max(28, (x2 - x1) * 0.45);

      if (e.bidirectional && e.reverseLabel) {
        const offset = 20;
        const topY1 = clamp(uMidY - offset, u.y + 12, u.y + u.h - 12);
        const topY2 = clamp(targetY - offset, v.y + 12, v.y + v.h - 12);
        const botY1 = clamp(uMidY + offset, u.y + 12, u.y + u.h - 12);
        const botY2 = clamp(targetY + offset, v.y + 12, v.y + v.h - 12);
        drawSegment(x1, topY1, x1 + dx, topY1, x2 - dx, topY2, x2, topY2, false, true, e.label, 0, -4);
        drawSegment(x2, botY2, x2 - dx, botY2, x1 + dx, botY1, x1, botY1, false, true, e.reverseLabel, 0, 4);
        return;
      }
      const sy1 = clamp(uMidY + pOff, u.y + 14, u.y + u.h - 14);
      const sy2 = clamp(targetY + pOff, v.y + 14, v.y + v.h - 14);
      drawSegment(x1, sy1, x1 + dx, sy1, x2 - dx, sy2, x2, sy2, e.bidirectional, !e.undirected, e.label);
      return;
    } else {
      const y1 = u.y + u.h;
      const y2 = v.y;
      const uMidX = u.x + u.w / 2;
      const targetX = clamp(uMidX, v.x + 24, v.x + v.w - 24);
      const dy = Math.max(24, (y2 - y1) * 0.48);

      if (e.bidirectional && e.reverseLabel) {
        const pm1 = measurePill(e.label);
        const pm2 = measurePill(e.reverseLabel);
        const halfSpread = Math.min(
          Math.max(28, Math.ceil((pm1.w + pm2.w) / 4) + 14),
          Math.floor(Math.min(u.w, v.w) / 2) - 16
        );
        const lx1 = uMidX - halfSpread;
        const lx2 = targetX - halfSpread;
        const rx1 = uMidX + halfSpread;
        const rx2 = targetX + halfSpread;
        const midY = (y1 + y2) / 2;

        const mEnd = ' marker-end="' + arrowUrl + '"';
        const d1 = 'M ' + Math.round(lx1) + ' ' + Math.round(y1) + ' C ' + Math.round(lx1) + ' ' + Math.round(y1 + dy) + ', ' + Math.round(lx2) + ' ' + Math.round(y2 - dy) + ', ' + Math.round(lx2) + ' ' + Math.round(y2);
        const d2 = 'M ' + Math.round(rx2) + ' ' + Math.round(y2) + ' C ' + Math.round(rx2) + ' ' + Math.round(y2 - dy) + ', ' + Math.round(rx1) + ' ' + Math.round(y1 + dy) + ', ' + Math.round(rx1) + ' ' + Math.round(y1);
        const leftPillCx = Math.min(lx1, lx2) - pm1.w / 2 - 12;
        const rightPillCx = Math.max(rx1, rx2) + pm2.w / 2 + 12;
        bounds.expand(Math.min(lx1, lx2), y1, Math.max(rx1, rx2), y2);
        edgePaths.push('<path d="' + d1 + '" class="dg-edge"' + dashAttr + mEnd + '/>');
        edgePaths.push('<path d="' + d2 + '" class="dg-edge"' + dashAttr + mEnd + '/>');
        const lp = renderPill(leftPillCx, midY, e.label, bounds);
        const rp = renderPill(rightPillCx, midY, e.reverseLabel, bounds);
        if (lp) labelPills.push(lp);
        if (rp) labelPills.push(rp);
        return;
      }
      const sx1 = clamp(uMidX + pOff, u.x + 18, u.x + u.w - 18);
      const sx2 = clamp(targetX + pOff, v.x + 18, v.x + v.w - 18);
      const pillDx = pOff ? (pOff > 0 ? 18 : -18) : 0;
      drawSegment(sx1, y1, sx1, y1 + dy, sx2, y2 - dy, sx2, y2, e.bidirectional, !e.undirected, e.label, pillDx, 0);
    }
  }

  function renderFlow(spec, uid) {
    if (!spec.nodes.length) return '';
    const layout = layoutFlow(spec);
    const bounds = createBounds();
    const allNodes = spec.nodes.map(function (n) { return layout.byId[n.id]; });

    // Group parallel edges sharing the same unordered endpoint pair so paths & labels never overlap
    const pairGroups = Object.create(null);
    spec.edges.forEach(function (e, idx) {
      const a = e.from < e.to ? e.from : e.to;
      const b = e.from < e.to ? e.to : e.from;
      const key = a + '|' + b;
      if (!pairGroups[key]) pairGroups[key] = [];
      pairGroups[key].push(idx);
    });
    const parallelOffsets = Object.create(null);
    Object.keys(pairGroups).forEach(function (key) {
      const list = pairGroups[key];
      if (list.length <= 1) return;
      const step = 36;
      list.forEach(function (edgeIdx, slot) {
        parallelOffsets[edgeIdx] = Math.round((slot - (list.length - 1) / 2) * step);
      });
    });

    const edgePaths = [];
    const labelPills = [];
    spec.edges.forEach(function (e, idx) {
      renderFlowEdge(e, idx, layout, uid, bounds, allNodes, parallelOffsets[idx] || 0, edgePaths, labelPills);
    });

    let groupsSvg = '';
    if (Array.isArray(spec.groups) && spec.groups.length) {
      spec.groups.forEach(function (g) {
        let gx1 = Infinity, gy1 = Infinity, gx2 = -Infinity, gy2 = -Infinity;
        g.nodes.forEach(function (nid) {
          const info = layout.byId[nid];
          if (!info) return;
          if (info.x < gx1) gx1 = info.x;
          if (info.y < gy1) gy1 = info.y;
          if (info.x + info.w > gx2) gx2 = info.x + info.w;
          if (info.y + info.h > gy2) gy2 = info.y + info.h;
        });
        if (!isFinite(gx1)) return;
        const padSide = 20;
        const padTop = g.label ? 38 : 20;
        const padBot = 20;
        const rx = gx1 - padSide;
        const ry = gy1 - padTop;
        const rw = (gx2 - gx1) + padSide * 2;
        const rh = (gy2 - gy1) + padTop + padBot;
        bounds.expand(rx, ry, rx + rw, ry + rh);
        groupsSvg += '<g class="dg-group dg-tone-' + g.tone + '">';
        groupsSvg += '<rect x="' + rx + '" y="' + ry + '" width="' + rw + '" height="' + rh + '" rx="10" class="dg-group-box"/>';
        if (g.label) {
          const lw = Math.max(48, measureText(g.label, 11.5, true, true) + 18);
          groupsSvg += '<rect x="' + (rx + 12) + '" y="' + (ry + 8) + '" width="' + lw + '" height="20" rx="4" class="dg-badge-bg"/>';
          groupsSvg += '<text x="' + Math.round(rx + 12 + lw / 2) + '" y="' + (ry + 22) + '" text-anchor="middle" class="dg-badge-text">' + escapeXml(g.label) + '</text>';
        }
        groupsSvg += '</g>';
      });
    }

    let nodesSvg = '';
    allNodes.forEach(function (info) {
      nodesSvg += renderFlowNode(info, bounds);
    });

    // Strict layer z-order: groups (back) -> edges -> nodes -> edge label pills (top)
    const inner =
      makeDefs(uid) +
      (groupsSvg ? '<g class="groups dg-groups">' + groupsSvg + '</g>' : '') +
      '<g class="edges dg-edges">' + edgePaths.join('') + '</g>' +
      '<g class="nodes dg-nodes">' + nodesSvg + '</g>' +
      '<g class="labels dg-labels">' + labelPills.join('') + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Schéma');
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

  // Plusieurs gros conteneurs de premier niveau : deux colonnes équilibrées au lieu d'une longue pile.
  function renderNested(spec) {
    if (!spec.boxes || spec.boxes.length < 2) return renderNestedSingle(spec);
    const metrics = spec.boxes.map(measureNestedBox);
    const total = metrics.reduce(function (s, m, i) { return s + m.h + (i ? 16 : 0); }, 0);
    if (total <= TARGET_MAX_HEIGHT) return renderNestedSingle(spec);
    let bestK = 1;
    let bestMax = Infinity;
    for (let k = 1; k < metrics.length; k++) {
      const a = metrics.slice(0, k).reduce(function (s, m, i) { return s + m.h + (i ? 16 : 0); }, 0);
      const b = metrics.slice(k).reduce(function (s, m, i) { return s + m.h + (i ? 16 : 0); }, 0);
      if (Math.max(a, b) < bestMax) { bestMax = Math.max(a, b); bestK = k; }
    }
    const bounds = createBounds();
    let svg = '';
    let xOff = 0;
    [metrics.slice(0, bestK), metrics.slice(bestK)].forEach(function (col) {
      const colW = col.reduce(function (m, it) { return Math.max(m, it.w); }, 0);
      let y = 0;
      col.forEach(function (m) {
        svg += renderNestedBox(m, xOff, y, colW, bounds);
        y += m.h + 16;
      });
      xOff += colW + 32;
    });
    return wrapSvg(svg, bounds, 16, spec.title || 'Architecture imbriquée');
  }

  function renderNestedSingle(spec) {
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

    // Long arbre vertical (> 11 lignes) : les sous-arbres de tête sont répartis sur 2 colonnes équilibrées
    rows.forEach(function (r, i) { r.col = 0; r.row = i; });
    let colCount = 1;
    if (rows.length > 11) {
      const unitDepth = spec.items.length >= 2 ? 0 : 1;
      const header = unitDepth; // une racine unique reste seule en tête
      const starts = [];
      rows.forEach(function (r, i) { if (r.depth === unitDepth && i >= header) starts.push(i); });
      if (starts.length >= 2) {
        let bestK = -1;
        let bestMax = Infinity;
        for (let k = 1; k < starts.length; k++) {
          const left = starts[k] - header;
          const right = rows.length - starts[k];
          if (Math.max(left, right) < bestMax) { bestMax = Math.max(left, right); bestK = k; }
        }
        const split = starts[bestK];
        for (let i = split; i < rows.length; i++) {
          const r = rows[i];
          r.col = 1;
          r.row = header + (i - split);
          if (unitDepth === 1) {
            r.depth -= 1;
            if (r.parentIdx === 0) r.parentIdx = -1;
          }
        }
        colCount = 2;
      }
    }
    const colMaxRight = [0, 0];
    const colNoteW = [0, 0];

    const rowH = 30;
    const indentW = 26;
    const pillPadX = 10;

    // Align annotations cleanly in a single right column
    let maxRight = 0;
    rows.forEach(function (r) {
      const right = r.depth * indentW + r.labelW + pillPadX * 2;
      if (right > maxRight) maxRight = right;
      if (right > colMaxRight[r.col]) colMaxRight[r.col] = right;
    });
    const colNoteX = [colMaxRight[0] + 28, colMaxRight[1] + 28];
    rows.forEach(function (r) {
      const span = r.note ? (colNoteX[r.col] + r.noteW + 6) : (colMaxRight[r.col] + 4);
      if (span > colNoteW[r.col]) colNoteW[r.col] = span;
    });
    const colX = [0, colNoteW[0] + 40];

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
        const trunkX = colX[r.col] + r.depth * indentW + 10;
        const y1 = r.row * rowH + 24;
        const y2 = rows[lastChildOf[r.idx]].row * rowH + 13;
        connectors += '<line x1="' + trunkX + '" y1="' + y1 + '" x2="' + trunkX + '" y2="' + y2 + '" class="dg-tree-line"/>';
      }
    });

    // Horizontal elbow + node pill + optional annotation
    rows.forEach(function (r) {
      const x = colX[r.col] + r.depth * indentW;
      const noteColX = colNoteX[r.col] + colX[r.col];
      const y = r.row * rowH;
      const cy = y + 13;

      if (r.parentIdx !== -1) {
        const parentX = colX[r.col] + (r.depth - 1) * indentW + 10;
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
     6. UML Sequence Diagram Renderer (`type: sequence`)
     ------------------------------------------------------------------------ */

  function renderSequence(spec, uid) {
    const parts = spec.participants || [];
    const msgs = spec.messages || [];
    if (!parts.length) return '';

    const bounds = createBounds();
    const headerH = 44;
    const minColGap = 44;
    const msgRowH = 54;
    const selfRowH = 58;
    const topMargin = 26;
    const botMargin = 22;

    // Measure participant boxes
    const pMetrics = parts.map(function (p) {
      const labelW = measureText(p.label, 13, false, true);
      const subW = p.sub ? measureText(p.sub, 11, true, false) : 0;
      const w = Math.max(116, Math.ceil(Math.max(labelW, subW) + 32));
      const h = p.sub ? 52 : headerH;
      return { p: p, w: w, h: h, cx: 0 };
    });
    const pIdxById = Object.create(null);
    pMetrics.forEach(function (pm, i) { pIdxById[pm.p.id] = i; });
    const maxHeadH = pMetrics.reduce(function (m, pm) { return Math.max(m, pm.h); }, headerH);

    // Ensure adjacent column spacing accommodates message labels between them
    const colGaps = [];
    for (let i = 0; i < pMetrics.length - 1; i++) {
      colGaps.push(Math.round((pMetrics[i].w + pMetrics[i + 1].w) / 2) + minColGap);
    }
    msgs.forEach(function (m) {
      const i1 = pIdxById[m.from];
      const i2 = pIdxById[m.to];
      if (i1 == null || i2 == null || i1 === i2) return;
      const lo = Math.min(i1, i2);
      const hi = Math.max(i1, i2);
      const needed = Math.max(140, measureText(m.label || '', 11.5, true, false) + 56);
      const span = hi - lo;
      const perGap = Math.ceil(needed / span);
      for (let g = lo; g < hi; g++) {
        if (perGap > colGaps[g]) colGaps[g] = perGap;
      }
    });

    // Assign participant X centers
    let curCx = Math.round(pMetrics[0].w / 2);
    pMetrics[0].cx = curCx;
    for (let i = 1; i < pMetrics.length; i++) {
      curCx += colGaps[i - 1];
      pMetrics[i].cx = curCx;
    }

    // Pre-measure optional notes on messages so row spacing never overlaps them
    const msgNotes = msgs.map(function (m) {
      if (!m.note) return null;
      const lines = wrapNodeLines(m.note, 34, 3);
      if (!lines.length) return null;
      let maxW = 0;
      lines.forEach(function (ln) {
        const lw = measureText(ln, 11, true, false);
        if (lw > maxW) maxW = lw;
      });
      return {
        lines: lines,
        w: Math.max(116, Math.ceil(maxW + 26)),
        h: 14 + lines.length * 15
      };
    });

    // Compute message Y positions (accounting for fragment headers & else dividers)
    const frags = Array.isArray(spec.fragments) ? spec.fragments : [];
    const fragStartMap = Object.create(null);
    const fragElseMap = Object.create(null);
    frags.forEach(function (f) {
      fragStartMap[f.startIdx] = (fragStartMap[f.startIdx] || 0) + 1;
      (f.sections || []).forEach(function (sec) {
        fragElseMap[sec.idx] = (fragElseMap[sec.idx] || 0) + 1;
      });
    });

    let curY = maxHeadH + topMargin + 18;
    const msgY = [];
    msgs.forEach(function (m, idx) {
      if (fragStartMap[idx]) curY += fragStartMap[idx] * 26;
      if (fragElseMap[idx]) curY += fragElseMap[idx] * 24;
      msgY.push(curY);
      const baseH = m.kind === 'ref' ? 54 : (m.from === m.to ? selfRowH : msgRowH);
      const noteDim = msgNotes[idx];
      curY += baseH + (noteDim ? (noteDim.h + 16) : 0);
    });
    const lifelineEndY = Math.max(maxHeadH + 80, curY + botMargin + (frags.length ? 16 : 0));

    // Compute activation spans per participant
    const activations = [];
    const activeStack = Object.create(null);
    msgs.forEach(function (m, idx) {
      const y = msgY[idx];
      if (m.kind !== 'return' && m.from !== m.to) {
        if (!activeStack[m.to]) activeStack[m.to] = [];
        activeStack[m.to].push({ y1: y - 4, y2: y + 26 });
      } else if (m.kind === 'return' && activeStack[m.from] && activeStack[m.from].length) {
        const span = activeStack[m.from].pop();
        span.y2 = y + 4;
        activations.push({ pid: m.from, y1: span.y1, y2: span.y2 });
      }
    });
    Object.keys(activeStack).forEach(function (pid) {
      activeStack[pid].forEach(function (span) {
        activations.push({ pid: pid, y1: span.y1, y2: span.y2 });
      });
    });

    let lifelinesSvg = '';
    let headersSvg = '';
    let fragmentsSvg = '';
    let activationsSvg = '';
    let arrowsSvg = '';
    let labelsSvg = '';

    // Lifelines & headers/footers
    pMetrics.forEach(function (pm) {
      const x = Math.round(pm.cx - pm.w / 2);
      const y = Math.round((maxHeadH - pm.h) / 2);
      const endY = (pm.p.destroyAt != null && pm.p.destroyAt >= 0 && msgY[pm.p.destroyAt] != null)
        ? (msgY[pm.p.destroyAt] + 22)
        : lifelineEndY;
      bounds.expand(x, y, x + pm.w, lifelineEndY + 26);

      lifelinesSvg += '<line x1="' + pm.cx + '" y1="' + (y + pm.h) + '" x2="' + pm.cx + '" y2="' + endY + '" class="dg-seq-lifeline"/>';
      if (endY < lifelineEndY) {
        const dx = 8;
        lifelinesSvg += '<path d="M ' + (pm.cx - dx) + ' ' + (endY - dx) + ' L ' + (pm.cx + dx) + ' ' + (endY + dx) + ' M ' + (pm.cx + dx) + ' ' + (endY - dx) + ' L ' + (pm.cx - dx) + ' ' + (endY + dx) + '" class="dg-edge"/>';
      }

      // Top participant card (or actor stickman header)
      headersSvg += '<g class="dg-node dg-tone-' + pm.p.tone + '">';
      if (pm.p.actor) {
        const ay = y - 10;
        headersSvg += '<circle cx="' + pm.cx + '" cy="' + (ay + 8) + '" r="6.5" class="dg-box"/>';
        headersSvg += '<line x1="' + pm.cx + '" y1="' + (ay + 15) + '" x2="' + pm.cx + '" y2="' + (ay + 30) + '" class="dg-edge"/>';
        headersSvg += '<line x1="' + (pm.cx - 10) + '" y1="' + (ay + 20) + '" x2="' + (pm.cx + 10) + '" y2="' + (ay + 20) + '" class="dg-edge"/>';
        headersSvg += '<line x1="' + pm.cx + '" y1="' + (ay + 30) + '" x2="' + (pm.cx - 8) + '" y2="' + (ay + 40) + '" class="dg-edge"/>';
        headersSvg += '<line x1="' + pm.cx + '" y1="' + (ay + 30) + '" x2="' + (pm.cx + 8) + '" y2="' + (ay + 40) + '" class="dg-edge"/>';
        headersSvg += '<text x="' + pm.cx + '" y="' + (y + pm.h - 2) + '" text-anchor="middle" class="dg-title">' + escapeXml(pm.p.label) + '</text>';
        bounds.expand(pm.cx - pm.w / 2, ay, pm.cx + pm.w / 2, y + pm.h);
      } else {
        headersSvg += '<rect x="' + x + '" y="' + y + '" width="' + pm.w + '" height="' + pm.h + '" rx="6" class="dg-box"/>';
        if (pm.p.sub) {
          headersSvg += '<text x="' + pm.cx + '" y="' + (y + 22) + '" text-anchor="middle" class="dg-title">' + escapeXml(pm.p.label) + '</text>';
          headersSvg += '<text x="' + pm.cx + '" y="' + (y + 40) + '" text-anchor="middle" class="dg-sub">' + escapeXml(pm.p.sub) + '</text>';
        } else {
          headersSvg += '<text x="' + pm.cx + '" y="' + Math.round(y + pm.h / 2 + 5) + '" text-anchor="middle" class="dg-title">' + escapeXml(pm.p.label) + '</text>';
        }
      }
      headersSvg += '</g>';

      if (endY === lifelineEndY) {
        const footW = Math.min(pm.w, Math.max(76, measureText(pm.p.label, 11.5, false, true) + 22));
        const fx = Math.round(pm.cx - footW / 2);
        headersSvg += '<g class="dg-node dg-tone-' + pm.p.tone + '">';
        headersSvg += '<rect x="' + fx + '" y="' + lifelineEndY + '" width="' + footW + '" height="24" rx="5" class="dg-box dg-seq-foot"/>';
        headersSvg += '<text x="' + pm.cx + '" y="' + (lifelineEndY + 16) + '" text-anchor="middle" class="dg-sub">' + escapeXml(pm.p.label) + '</text>';
        headersSvg += '</g>';
      }
    });

    // Combined fragments (alt, opt, loop, par, break, critical)
    if (frags.length && pMetrics.length) {
      const leftX = pMetrics[0].cx - Math.round(pMetrics[0].w / 2) - 12;
      const rightX = pMetrics[pMetrics.length - 1].cx + Math.round(pMetrics[pMetrics.length - 1].w / 2) + 12;
      frags.forEach(function (f, fi) {
        const si = Math.max(0, Math.min(msgs.length - 1, f.startIdx));
        const ei = Math.max(si, Math.min(msgs.length - 1, f.endIdx));
        if (msgY[si] == null) return;
        const inset = (fi % 3) * 6;
        const fx = leftX + inset;
        const fw = Math.max(120, rightX - leftX - inset * 2);
        const fy = msgY[si] - 32;
        const fy2 = (msgY[ei] != null ? msgY[ei] : msgY[si]) + 28;
        const fh = Math.max(48, fy2 - fy);
        const tagW = Math.max(44, measureText(f.kind, 11, true, true) + 18);
        const tagH = 20;
        fragmentsSvg += '<g class="dg-seq-frag">';
        fragmentsSvg += '<rect x="' + fx + '" y="' + fy + '" width="' + fw + '" height="' + fh + '" rx="4" class="dg-seq-frag-box"/>';
        fragmentsSvg += '<path d="M ' + fx + ' ' + fy + ' H ' + (fx + tagW) + ' V ' + (fy + tagH - 6) + ' L ' + (fx + tagW - 6) + ' ' + (fy + tagH) + ' H ' + fx + ' Z" class="dg-seq-frag-tab"/>';
        fragmentsSvg += '<text x="' + (fx + 8) + '" y="' + (fy + 14) + '" text-anchor="start" class="dg-seq-frag-op">' + escapeXml(f.kind) + '</text>';
        if (f.guard) {
          fragmentsSvg += '<text x="' + (fx + tagW + 10) + '" y="' + (fy + 14) + '" text-anchor="start" class="dg-seq-frag-guard">' + escapeXml(f.guard) + '</text>';
        }
        (f.sections || []).forEach(function (sec) {
          const sy = (msgY[sec.idx] != null ? msgY[sec.idx] : fy2) - 24;
          fragmentsSvg += '<line x1="' + fx + '" y1="' + sy + '" x2="' + (fx + fw) + '" y2="' + sy + '" class="dg-seq-frag-div"/>';
          if (sec.guard) {
            fragmentsSvg += '<text x="' + (fx + 10) + '" y="' + (sy + 14) + '" text-anchor="start" class="dg-seq-frag-guard">' + escapeXml(sec.guard) + '</text>';
          }
        });
        fragmentsSvg += '</g>';
        bounds.expand(fx - 4, fy - 4, fx + fw + 4, fy + fh + 4);
      });
    }

    // Activation bars
    activations.forEach(function (act) {
      const idx = pIdxById[act.pid];
      if (idx == null) return;
      const cx = pMetrics[idx].cx;
      const h = Math.max(18, act.y2 - act.y1);
      activationsSvg += '<rect x="' + (cx - 5) + '" y="' + act.y1 + '" width="10" height="' + h + '" rx="2" class="dg-seq-act"/>';
    });

    // Messages
    msgs.forEach(function (m, idx) {
      if (m.kind === 'ref') {
        const y = msgY[idx];
        const rx1 = pMetrics[0].cx - Math.round(pMetrics[0].w / 2) + 8;
        const rx2 = pMetrics[pMetrics.length - 1].cx + Math.round(pMetrics[pMetrics.length - 1].w / 2) - 8;
        const rw = Math.max(140, rx2 - rx1);
        const rh = 38;
        const ry = y - 16;
        fragmentsSvg += '<g class="dg-seq-frag dg-seq-ref">';
        fragmentsSvg += '<rect x="' + rx1 + '" y="' + ry + '" width="' + rw + '" height="' + rh + '" rx="4" class="dg-box"/>';
        fragmentsSvg += '<path d="M ' + rx1 + ' ' + ry + ' H ' + (rx1 + 38) + ' V ' + (ry + 14) + ' L ' + (rx1 + 32) + ' ' + (ry + 20) + ' H ' + rx1 + ' Z" class="dg-seq-frag-tab"/>';
        fragmentsSvg += '<text x="' + (rx1 + 8) + '" y="' + (ry + 14) + '" text-anchor="start" class="dg-seq-frag-op">ref</text>';
        fragmentsSvg += '<text x="' + Math.round(rx1 + rw / 2) + '" y="' + (ry + 24) + '" text-anchor="middle" class="dg-title">' + escapeXml(m.label) + '</text>';
        fragmentsSvg += '</g>';
        bounds.expand(rx1, ry, rx1 + rw, ry + rh);
        return;
      }
      const i1 = pIdxById[m.from];
      const i2 = pIdxById[m.to];
      if (i1 == null || i2 == null) return;
      const y = msgY[idx];
      const x1 = pMetrics[i1].cx;
      const x2 = pMetrics[i2].cx;

      if (i1 === i2) {
        // Self-call loop on right side
        const loopW = 46;
        const loopH = 26;
        const pathD = 'M ' + (x1 + 5) + ' ' + y + ' H ' + (x1 + loopW) + ' V ' + (y + loopH) + ' H ' + (x1 + 7);
        arrowsSvg += '<path d="' + pathD + '" class="dg-edge" marker-end="url(#' + uid + '-arrow)"/>';
        if (m.label) {
          const lx = x1 + loopW + 10;
          const ly = Math.round(y + loopH / 2 + 4);
          const lw = measureText(m.label, 11.5, true, false);
          labelsSvg += '<text x="' + lx + '" y="' + ly + '" text-anchor="start" class="dg-seq-msg-text">' + escapeXml(m.label) + '</text>';
          bounds.expand(lx, ly - 14, lx + lw + 6, ly + 6);
        }
        const selfNote = msgNotes[idx];
        if (selfNote) {
          const nx = Math.round(x1 + 14);
          const ny = y + loopH + 10;
          const nw = selfNote.w;
          const nh = selfNote.h;
          const fold = 10;
          labelsSvg += '<g class="dg-seq-note">';
          labelsSvg += '<path d="M ' + nx + ' ' + ny + ' L ' + (nx + nw - fold) + ' ' + ny + ' L ' + (nx + nw) + ' ' + (ny + fold) + ' L ' + (nx + nw) + ' ' + (ny + nh) + ' L ' + nx + ' ' + (ny + nh) + ' Z" class="dg-seq-note-box"/>';
          labelsSvg += '<path d="M ' + (nx + nw - fold) + ' ' + ny + ' L ' + (nx + nw - fold) + ' ' + (ny + fold) + ' L ' + (nx + nw) + ' ' + (ny + fold) + '" class="dg-divider" fill="none"/>';
          selfNote.lines.forEach(function (ln, li) {
            labelsSvg += '<text x="' + (nx + 10) + '" y="' + (ny + 17 + li * 15) + '" text-anchor="start" class="dg-seq-note-text">' + escapeXml(ln) + '</text>';
          });
          labelsSvg += '</g>';
          bounds.expand(nx, ny, nx + nw, ny + nh);
        }
        return;
      }

      const dir = x2 > x1 ? 1 : -1;
      const sx = x1 + dir * 6;
      const ex = x2 - dir * 8;
      const isReturn = m.kind === 'return';
      const isAsync = m.kind === 'async';
      const dashAttr = isReturn ? ' stroke-dasharray="5 4"' : '';
      const marker = (isReturn || isAsync) ? ('url(#' + uid + '-arrow-open)') : ('url(#' + uid + '-arrow)');

      arrowsSvg += '<line x1="' + sx + '" y1="' + y + '" x2="' + ex + '" y2="' + y + '" class="dg-edge' + (isReturn ? ' dg-seq-return' : '') + '"' + dashAttr + ' marker-end="' + marker + '"/>';

      // Step badge + label centered above arrow
      const midX = Math.round((sx + ex) / 2);
      if (m.label) {
        const labelText = (idx + 1) + '. ' + m.label;
        const pill = renderPill(midX, y - 15, labelText, bounds);
        labelsSvg += pill;
      }

      const noteDim = msgNotes[idx];
      if (noteDim) {
        const nw = noteDim.w;
        const nh = noteDim.h;
        const nx = Math.round(midX - nw / 2);
        const ny = y + 10;
        const fold = 10;
        labelsSvg += '<g class="dg-seq-note">';
        labelsSvg += '<path d="M ' + nx + ' ' + ny + ' L ' + (nx + nw - fold) + ' ' + ny + ' L ' + (nx + nw) + ' ' + (ny + fold) + ' L ' + (nx + nw) + ' ' + (ny + nh) + ' L ' + nx + ' ' + (ny + nh) + ' Z" class="dg-seq-note-box"/>';
        labelsSvg += '<path d="M ' + (nx + nw - fold) + ' ' + ny + ' L ' + (nx + nw - fold) + ' ' + (ny + fold) + ' L ' + (nx + nw) + ' ' + (ny + fold) + '" class="dg-divider" fill="none"/>';
        noteDim.lines.forEach(function (ln, li) {
          labelsSvg += '<text x="' + (nx + 10) + '" y="' + (ny + 17 + li * 15) + '" text-anchor="start" class="dg-seq-note-text">' + escapeXml(ln) + '</text>';
        });
        labelsSvg += '</g>';
        bounds.expand(nx, ny, nx + nw, ny + nh);
      }
    });

    const inner =
      makeDefs(uid) +
      '<g class="dg-seq-lifelines">' + lifelinesSvg + '</g>' +
      '<g class="dg-seq-fragments">' + fragmentsSvg + '</g>' +
      '<g class="dg-seq-activations">' + activationsSvg + '</g>' +
      '<g class="edges dg-edges">' + arrowsSvg + '</g>' +
      '<g class="nodes dg-nodes">' + headersSvg + '</g>' +
      '<g class="labels dg-labels">' + labelsSvg + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Diagramme de séquence');
  }

  /* ------------------------------------------------------------------------
     7. UML Class & Interface Diagram Renderer (`type: class`)
     ------------------------------------------------------------------------ */

  function sizeClassNode(cls) {
    const padX = 18;
    const headerLineH = 19;
    const stereoH = cls.stereotype ? 15 : 0;
    const rowH = 19;
    const nameW = measureText(cls.name, 13.5, false, true);
    const stereoW = cls.stereotype ? measureText('«' + cls.stereotype + '»', 11, true, false) : 0;
    let maxW = Math.max(nameW, stereoW);
    (cls.fields || []).forEach(function (f) {
      const w = measureText(f, 11.5, true, false);
      if (w > maxW) maxW = w;
    });
    (cls.methods || []).forEach(function (m) {
      const w = measureText(m, 11.5, true, false);
      if (w > maxW) maxW = w;
    });

    const w = Math.max(168, Math.ceil(maxW + padX * 2));
    const headH = 14 + stereoH + headerLineH + 10;
    const fieldsH = cls.fields.length ? (10 + cls.fields.length * rowH + 8) : 0;
    const methodsH = cls.methods.length ? (10 + cls.methods.length * rowH + 8) : 0;
    const h = headH + fieldsH + methodsH;
    return { w: w, h: h, headH: headH, fieldsH: fieldsH, methodsH: methodsH, rowH: rowH, padX: padX };
  }

  /* Empaquetage "masonry" des tables/classes : 2 à 4 colonnes équilibrées, séparées par des gouttières
     dans lesquelles passent les relations (aucune relation ne traverse une boîte). */
  function packClassBoxes(infos, gutterW) {
    const ROW_GAP = 36;
    const maxCols = Math.min(4, infos.length);
    let best = null;
    for (let cols = 2; cols <= maxCols; cols++) {
      const colH = [];
      const colW = [];
      const assign = [];
      for (let c = 0; c < cols; c++) { colH.push(0); colW.push(0); }
      infos.forEach(function (info) {
        let k = 0;
        for (let c = 1; c < cols; c++) if (colH[c] < colH[k]) k = c;
        assign.push(k);
        colH[k] += info.h + ROW_GAP;
        if (info.w > colW[k]) colW[k] = info.w;
      });
      const H = Math.max.apply(null, colH) - ROW_GAP;
      const cand = { cols: cols, assign: assign, colW: colW, H: H };
      if (H <= 500) { best = cand; break; }
      if (!best || H < best.H - 20) best = cand;
    }
    const colX = [];
    let x = 0;
    best.colW.forEach(function (w) { colX.push(x); x += w + gutterW; });
    const cursor = best.colW.map(function () { return 0; });
    infos.forEach(function (info, i) {
      const k = best.assign[i];
      info.col = k;
      info.layer = 0;
      info.x = colX[k] + Math.round((best.colW[k] - info.w) / 2);
      info.y = cursor[k];
      cursor[k] += info.h + ROW_GAP;
    });
    return { cols: best.cols, colX: colX, colW: best.colW, gutterW: gutterW, height: best.H, laneCount: [], topLanes: 0, placedPills: [] };
  }

  function routePackedEdge(pk, src, dst) {
    function anchorY(info, side) {
      const key = '_anchor' + side;
      const k = info[key] || 0;
      info[key] = k + 1;
      return info.y + Math.min(info.h - 12, 30 + k * 16);
    }
    function gutterX(g) {
      const right = pk.colX[g] + pk.colW[g];
      const base = g < pk.cols - 1 ? right + pk.gutterW / 2 : right + 30;
      const n = pk.laneCount[g] || 0;
      pk.laneCount[g] = n + 1;
      return base + ((n % 5) - 2) * 9;
    }
    const cA = src.col;
    const cB = dst.col;
    let pts;
    let pillX;
    let pillY;
    if (cA === cB) {
      const gx = gutterX(cA);
      const ya = anchorY(src, 'R');
      const yb = anchorY(dst, 'R');
      pts = [[src.x + src.w, ya], [gx, ya], [gx, yb], [dst.x + dst.w, yb]];
      pillX = gx;
      pillY = Math.round((ya + yb) / 2);
    } else {
      const toRight = cA < cB;
      const gA = gutterX(toRight ? cA : cA - 1);
      const gB = toRight ? (cB - 1 === cA ? gA : gutterX(cB - 1)) : (cA - 1 === cB ? gA : gutterX(cB));
      const ya = anchorY(src, toRight ? 'R' : 'L');
      const yb = anchorY(dst, toRight ? 'L' : 'R');
      const sx = toRight ? src.x + src.w : src.x;
      const dx = toRight ? dst.x : dst.x + dst.w;
      if (gA === gB) {
        pts = [[sx, ya], [gA, ya], [gA, yb], [dx, yb]];
        pillX = gA;
        pillY = Math.round((ya + yb) / 2);
      } else {
        const topY = -(16 + 10 * pk.topLanes);
        pk.topLanes++;
        pts = [[sx, ya], [gA, ya], [gA, topY], [gB, topY], [gB, yb], [dx, yb]];
        pillX = Math.round((gA + gB) / 2);
        pillY = topY;
      }
    }
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    pts.forEach(function (p) {
      x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]);
      x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]);
    });
    return {
      d: 'M ' + pts.map(function (p) { return Math.round(p[0]) + ' ' + Math.round(p[1]); }).join(' L '),
      pillX: pillX,
      pillY: pillY,
      box: [x1 - 8, y1 - 8, x2 + 8, y2 + 8]
    };
  }

  function renderClassDiagram(spec, uid) {
    const classes = spec.classes || [];
    const rels = spec.relations || [];
    if (!classes.length) return '';

    // Adapt into layered flow layout: invert extends/implements for ranking so parents sit ABOVE children
    const flowNodes = classes.map(function (c) {
      return { id: c.id, label: c.name, sub: [], items: [], note: '', tone: c.tone, shape: 'rect', pos: null, _cls: c };
    });
    const layoutEdges = rels.map(function (r) {
      const invert = (r.kind === 'extends' || r.kind === 'implements');
      return {
        from: invert ? r.to : r.from,
        to: invert ? r.from : r.to,
        label: r.label,
        reverseLabel: '',
        bidirectional: false,
        dashed: false,
        undirected: false
      };
    });

    // Compute custom dimensions via layoutFlow with overridden sizing
    const dimById = Object.create(null);
    classes.forEach(function (c) { dimById[c.id] = sizeClassNode(c); });

    const isLR = spec.dir === 'LR';
    const byId = Object.create(null);
    flowNodes.forEach(function (n, idx) {
      const dim = dimById[n.id];
      byId[n.id] = { node: n, dim: dim, w: dim.w, h: dim.h, noteW: 0, order: idx, layer: 0, x: 0, y: 0 };
    });

    // Topological layer assignment (cycle-safe)
    const outAdj = Object.create(null);
    flowNodes.forEach(function (n) { outAdj[n.id] = []; });
    layoutEdges.forEach(function (e, idx) {
      if (outAdj[e.from]) outAdj[e.from].push({ to: e.to, idx: idx });
    });
    const state = Object.create(null);
    const backEdges = Object.create(null);
    function dfs(id) {
      state[id] = 1;
      (outAdj[id] || []).forEach(function (ed) {
        if (state[ed.to] === 1) backEdges[ed.idx] = true;
        else if (!state[ed.to]) dfs(ed.to);
      });
      state[id] = 2;
    }
    flowNodes.forEach(function (n) { if (!state[n.id]) dfs(n.id); });
    for (let iter = 0; iter < flowNodes.length; iter++) {
      let changed = false;
      layoutEdges.forEach(function (e, idx) {
        if (backEdges[idx]) return;
        const a = byId[e.from];
        const b = byId[e.to];
        if (a && b && b.layer < a.layer + 1) {
          b.layer = a.layer + 1;
          changed = true;
        }
      });
      if (!changed) break;
    }
    const layers = [];
    flowNodes.forEach(function (n) {
      const info = byId[n.id];
      if (!layers[info.layer]) layers[info.layer] = [];
      layers[info.layer].push(info);
    });
    const mainGap = isLR ? 110 : 84;
    const crossGap = isLR ? 34 : 44;
    const layerMainSizes = layers.map(function (grp) {
      return grp.reduce(function (m, info) { return Math.max(m, isLR ? info.w : info.h); }, 0);
    });
    const layerCrossSizes = layers.map(function (grp) {
      let total = 0;
      grp.forEach(function (info, idx) {
        total += (isLR ? info.h : info.w);
        if (idx > 0) total += crossGap;
      });
      return total;
    });
    const maxCross = layerCrossSizes.reduce(function (m, v) { return Math.max(m, v); }, 0);
    let mainCursor = 0;
    layers.forEach(function (grp, l) {
      const crossStart = Math.round((maxCross - layerCrossSizes[l]) / 2);
      let crossCursor = crossStart;
      grp.forEach(function (info) {
        if (isLR) {
          info.x = mainCursor + Math.round((layerMainSizes[l] - info.w) / 2);
          info.y = crossCursor;
          crossCursor += info.h + crossGap;
        } else {
          info.x = crossCursor;
          info.y = mainCursor + Math.round((layerMainSizes[l] - info.h) / 2);
          crossCursor += info.w + crossGap;
        }
      });
      mainCursor += layerMainSizes[l] + mainGap;
    });

    const bounds = createBounds();
    const edgePaths = [];
    const labelPills = [];

    // Dense schemas (5+ tables/classes, or 4+ when layered stack exceeds TARGET_MAX_HEIGHT):
    // masonry packing instead of one tall layered stack
    const layeredH = classes.reduce(function (m, c) { return Math.max(m, byId[c.id].y + byId[c.id].h); }, 0);
    let packed = null;
    if ((classes.length >= 5 || (classes.length >= 4 && layeredH > TARGET_MAX_HEIGHT)) && spec.pack !== false) {
      let widestPill = 0;
      rels.forEach(function (r) {
        const t = [r.label, r.multiplicity].filter(Boolean).join(' ');
        if (t) widestPill = Math.max(widestPill, measurePill(t).w);
      });
      packed = packClassBoxes(classes.map(function (c) { return byId[c.id]; }), Math.max(88, widestPill + 32));
    }

    // Group parallel relations sharing the same unordered endpoint pair
    const pairGroups = Object.create(null);
    rels.forEach(function (r, idx) {
      const a = r.from < r.to ? r.from : r.to;
      const b = r.from < r.to ? r.to : r.from;
      const key = a + '|' + b;
      if (!pairGroups[key]) pairGroups[key] = [];
      pairGroups[key].push(idx);
    });
    const parallelOffsets = Object.create(null);
    Object.keys(pairGroups).forEach(function (key) {
      const list = pairGroups[key];
      if (list.length <= 1) return;
      const step = 32;
      list.forEach(function (relIdx, slot) {
        parallelOffsets[relIdx] = Math.round((slot - (list.length - 1) / 2) * step);
      });
    });

    let skipChannelIdx = 0;

    // Draw UML relations (with parallel-edge separation and cross-layer detour routing)
    rels.forEach(function (r, idx) {
      const src = byId[r.from];
      const dst = byId[r.to];
      if (!src || !dst) return;

      const pOff = parallelOffsets[idx] || 0;
      const layerSpan = Math.abs(src.layer - dst.layer);
      const srcCx = Math.round(src.x + src.w / 2);
      const srcCy = Math.round(src.y + src.h / 2);
      const dstCx = Math.round(dst.x + dst.w / 2);
      const dstCy = Math.round(dst.y + dst.h / 2);

      const dashed = (r.kind === 'implements' || r.kind === 'uses' || r.kind === 'assoc') ? ' stroke-dasharray="5 4"' : '';
      let markers = '';
      if (r.kind === 'extends' || r.kind === 'implements') {
        markers = ' marker-end="url(#' + uid + '-triangle-hollow)"';
      } else if (r.kind === 'composition') {
        markers = ' marker-start="url(#' + uid + '-diamond-filled)"';
      } else if (r.kind === 'aggregation') {
        markers = ' marker-start="url(#' + uid + '-diamond-hollow)"';
      } else if (r.kind === 'uses' || r.kind === 'navigable') {
        markers = ' marker-end="url(#' + uid + '-arrow-open)"';
      } else if (r.kind === 'assoc') {
        markers = '';
      } else {
        markers = '';
      }

      const cardJoined = (r.fromCard || r.toCard) ? ((r.fromCard || '') + (r.fromCard && r.toCard ? ' · ' : '') + (r.toCard || '')) : r.multiplicity;
      const pillText = [r.label, cardJoined].filter(Boolean).join(' ');
      let d = '';
      let pillX = 0;
      let pillY = 0;

      if (packed) {
        const pr = routePackedEdge(packed, src, dst);
        d = pr.d;
        pillX = pr.pillX;
        pillY = pr.pillY;
        if (pillText) {
          const pm = measurePill(pillText);
          const overlaps = function (cx, cy) {
            return packed.placedPills.some(function (o) {
              return Math.abs(cx - o.x) < (pm.w + o.w) / 2 + 6 && Math.abs(cy - o.y) < (pm.h + o.h) / 2 + 4;
            });
          };
          for (let step = 1; step <= 8 && overlaps(pillX, pillY); step++) {
            const dy = Math.ceil(step / 2) * (pm.h + 6) * (step % 2 === 1 ? 1 : -1);
            if (!overlaps(pillX, pr.pillY + dy)) { pillY = pr.pillY + dy; break; }
          }
          packed.placedPills.push({ x: pillX, y: pillY, w: pm.w, h: pm.h });
        }
        bounds.expand(pr.box[0], pr.box[1], pr.box[2], pr.box[3]);
      } else if (layerSpan > 1) {
        // Cross-layer obstacle avoidance: route around intermediate layers via outer gutter
        const loLayer = Math.min(src.layer, dst.layer);
        const hiLayer = Math.max(src.layer, dst.layer);
        skipChannelIdx++;
        if (!isLR) {
          let maxRight = Math.max(src.x + src.w, dst.x + dst.w);
          for (let l = loLayer + 1; l < hiLayer; l++) {
            (layers[l] || []).forEach(function (info) {
              if (info.x + info.w > maxRight) maxRight = info.x + info.w;
            });
          }
          const gutterX = maxRight + 38 + (skipChannelIdx - 1) * 28 + Math.round(pOff * 0.5);
          const x1 = src.x + src.w;
          const y1 = clamp(srcCy + pOff, src.y + 14, src.y + src.h - 14);
          const x2 = dst.x + dst.w;
          const y2 = clamp(dstCy + pOff, dst.y + 14, dst.y + dst.h - 14);
          d = 'M ' + x1 + ' ' + y1 + ' C ' + gutterX + ' ' + y1 + ', ' + gutterX + ' ' + y2 + ', ' + x2 + ' ' + y2;
          pillX = Math.round(0.25 * ((x1 + x2) / 2) + 0.75 * gutterX);
          pillY = Math.round((y1 + y2) / 2);
          bounds.expand(Math.min(x1, x2) - 6, Math.min(y1, y2) - 6, gutterX + 12, Math.max(y1, y2) + 6);
        } else {
          let maxBot = Math.max(src.y + src.h, dst.y + dst.h);
          for (let l = loLayer + 1; l < hiLayer; l++) {
            (layers[l] || []).forEach(function (info) {
              if (info.y + info.h > maxBot) maxBot = info.y + info.h;
            });
          }
          const gutterY = maxBot + 38 + (skipChannelIdx - 1) * 28 + Math.round(pOff * 0.5);
          const x1 = clamp(srcCx + pOff, src.x + 14, src.x + src.w - 14);
          const y1 = src.y + src.h;
          const x2 = clamp(dstCx + pOff, dst.x + 14, dst.x + dst.w - 14);
          const y2 = dst.y + dst.h;
          d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + gutterY + ', ' + x2 + ' ' + gutterY + ', ' + x2 + ' ' + y2;
          pillX = Math.round((x1 + x2) / 2);
          pillY = Math.round(0.25 * ((y1 + y2) / 2) + 0.75 * gutterY);
          bounds.expand(Math.min(x1, x2) - 6, Math.min(y1, y2) - 6, Math.max(x1, x2) + 6, gutterY + 12);
        }
      } else if (Math.abs(dstCy - srcCy) >= Math.abs(dstCx - srcCx)) {
        const goingDown = dstCy >= srcCy;
        const x1 = clamp(srcCx + pOff, src.x + 14, src.x + src.w - 14);
        const y1 = goingDown ? (src.y + src.h) : src.y;
        const x2 = clamp(dstCx + pOff, dst.x + 14, dst.x + dst.w - 14);
        const y2 = goingDown ? dst.y : (dst.y + dst.h);
        const midY = Math.round((y1 + y2) / 2);
        const bowX = Math.round(pOff * 0.6);
        d = 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + bowX) + ' ' + midY + ', ' + (x2 + bowX) + ' ' + midY + ', ' + x2 + ' ' + y2;
        pillX = Math.round((x1 + x2) / 2 + bowX);
        pillY = midY;
        bounds.expand(Math.min(x1, x2, x1 + bowX, x2 + bowX) - 6, Math.min(y1, y2) - 6, Math.max(x1, x2, x1 + bowX, x2 + bowX) + 6, Math.max(y1, y2) + 6);
      } else {
        const goingRight = dstCx >= srcCx;
        const x1 = goingRight ? (src.x + src.w) : src.x;
        const y1 = clamp(srcCy + pOff, src.y + 14, src.y + src.h - 14);
        const x2 = goingRight ? dst.x : (dst.x + dst.w);
        const y2 = clamp(dstCy + pOff, dst.y + 14, dst.y + dst.h - 14);
        const midX = Math.round((x1 + x2) / 2);
        const bowY = Math.round(pOff * 0.6);
        d = 'M ' + x1 + ' ' + y1 + ' C ' + midX + ' ' + (y1 + bowY) + ', ' + midX + ' ' + (y2 + bowY) + ', ' + x2 + ' ' + y2;
        pillX = midX;
        pillY = Math.round((y1 + y2) / 2 + bowY);
        bounds.expand(Math.min(x1, x2) - 6, Math.min(y1, y2, y1 + bowY, y2 + bowY) - 6, Math.max(x1, x2) + 6, Math.max(y1, y2, y1 + bowY, y2 + bowY) + 6);
      }

      edgePaths.push('<path d="' + d + '" class="dg-edge"' + dashed + markers + '/>');

      if (pillText) {
        labelPills.push(renderPill(pillX, pillY, pillText, bounds));
      }
    });

    // Draw UML class boxes
    let nodesSvg = '';
    classes.forEach(function (c) {
      const info = byId[c.id];
      const d = info.dim;
      const x = info.x;
      const y = info.y;
      const w = info.w;
      const h = info.h;
      const cx = Math.round(x + w / 2);
      bounds.expand(x, y, x + w, y + h);

      nodesSvg += '<g class="dg-node dg-uml-class dg-tone-' + c.tone + (c.instance ? ' is-instance' : '') + (c.abstract ? ' is-abstract' : '') + '">';
      if (c.isNote) {
        const fold = 12;
        nodesSvg += '<path d="M ' + x + ' ' + y + ' L ' + (x + w - fold) + ' ' + y + ' L ' + (x + w) + ' ' + (y + fold) + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z" class="dg-seq-note-box"/>';
        nodesSvg += '<path d="M ' + (x + w - fold) + ' ' + y + ' L ' + (x + w - fold) + ' ' + (y + fold) + ' L ' + (x + w) + ' ' + (y + fold) + '" class="dg-divider" fill="none"/>';
        let ny = y + 20;
        nodesSvg += '<text x="' + (x + d.padX) + '" y="' + ny + '" text-anchor="start" class="dg-seq-note-text" font-weight="600">' + escapeXml(c.name) + '</text>';
        ny += 18;
        c.fields.forEach(function (fld) {
          nodesSvg += '<text x="' + (x + d.padX) + '" y="' + ny + '" text-anchor="start" class="dg-seq-note-text">' + escapeXml(fld) + '</text>';
          ny += d.rowH;
        });
        nodesSvg += '</g>';
        return;
      }
      nodesSvg += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6" class="dg-box"/>';
      // Header tinted band
      nodesSvg += '<path d="M ' + x + ' ' + (y + 6) + ' Q ' + x + ' ' + y + ' ' + (x + 6) + ' ' + y + ' L ' + (x + w - 6) + ' ' + y + ' Q ' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + 6) + ' L ' + (x + w) + ' ' + (y + d.headH) + ' L ' + x + ' ' + (y + d.headH) + ' Z" class="dg-uml-head"/>';

      let ty = y + 18;
      if (c.stereotype) {
        nodesSvg += '<text x="' + cx + '" y="' + ty + '" text-anchor="middle" class="dg-uml-stereo">«' + escapeXml(c.stereotype) + '»</text>';
        ty += 16;
      } else {
        ty += 7;
      }
      const titleDeco = c.instance ? ' text-decoration="underline"' : '';
      const titleStyle = c.abstract ? ' font-style="italic"' : '';
      nodesSvg += '<text x="' + cx + '" y="' + ty + '" text-anchor="middle" class="dg-title"' + titleDeco + titleStyle + '>' + escapeXml(c.name) + '</text>';

      let curY = y + d.headH;
      if (c.fields.length) {
        nodesSvg += '<line x1="' + x + '" y1="' + curY + '" x2="' + (x + w) + '" y2="' + curY + '" class="dg-divider"/>';
        let fy = curY + 21;
        c.fields.forEach(function (fld) {
          const isStatic = /\{static\}/i.test(fld);
          const clean = fld.replace(/\s*\{static\}\s*/gi, '').trim();
          nodesSvg += '<text x="' + (x + d.padX) + '" y="' + fy + '" text-anchor="start" class="dg-item"' + (isStatic ? ' text-decoration="underline"' : '') + '>' + escapeXml(clean) + '</text>';
          fy += d.rowH;
        });
        curY += d.fieldsH;
      }
      if (c.methods.length) {
        nodesSvg += '<line x1="' + x + '" y1="' + curY + '" x2="' + (x + w) + '" y2="' + curY + '" class="dg-divider"/>';
        let my = curY + 21;
        c.methods.forEach(function (meth) {
          const isStatic = /\{static\}/i.test(meth);
          const isAbstract = /\{abstract\}/i.test(meth);
          const clean = meth.replace(/\s*\{(?:static|abstract)\}\s*/gi, '').trim();
          nodesSvg += '<text x="' + (x + d.padX) + '" y="' + my + '" text-anchor="start" class="dg-item"' + (isStatic ? ' text-decoration="underline"' : '') + (isAbstract ? ' font-style="italic"' : '') + '>' + escapeXml(clean) + '</text>';
          my += d.rowH;
        });
      }
      nodesSvg += '</g>';
    });

    const inner =
      makeDefs(uid) +
      '<g class="edges dg-edges">' + edgePaths.join('') + '</g>' +
      '<g class="nodes dg-nodes">' + nodesSvg + '</g>' +
      '<g class="labels dg-labels">' + labelPills.join('') + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Diagramme de classes UML');
  }

  /* ------------------------------------------------------------------------
     8. Stack & Heap Memory Diagram Renderer (`type: memory`)
     ------------------------------------------------------------------------ */

  function renderMemory(spec, uid) {
    const stack = spec.stack || [];
    const heap = spec.heap || [];
    if (!stack.length && !heap.length) return '';

    const bounds = createBounds();
    const zonePad = 18;
    const zoneHeadH = 34;
    const rowH = 26;
    const frameGap = 14;
    const objGap = 18;
    const colGap = 104;

    // Measure Stack frames
    let stackInnerW = 210;
    stack.forEach(function (f) {
      const fw = measureText(f.frame, 12.5, true, true) + 28;
      if (fw > stackInnerW) stackInnerW = fw;
      f.vars.forEach(function (v) {
        const leftTxt = (v.type ? v.type + ' ' : '') + v.name;
        const rightTxt = v.ref ? 'ref' : (v.value || 'null');
        const rw = measureText(leftTxt, 11.5, true, false) + measureText(rightTxt, 11.5, true, false) + 56;
        if (rw > stackInnerW) stackInnerW = rw;
      });
    });
    stackInnerW = Math.min(340, Math.ceil(stackInnerW));

    // Measure Heap objects
    let heapInnerW = 220;
    const heapSizes = heap.map(function (h) {
      let w = measureText(h.type + (h.address ? ' ' + h.address : ''), 12.5, true, true) + 36;
      h.fields.forEach(function (fld) {
        const rightTxt = fld.ref ? 'ref' : fld.value;
        const rw = measureText(fld.name, 11.5, true, false) + measureText(rightTxt, 11.5, true, false) + 52;
        if (rw > w) w = rw;
      });
      if (h.cells && h.cells.length) {
        const cellW = Math.max(40, h.cells.reduce(function (m, c) {
          return Math.max(m, measureText(c.value || '•', 11.5, true, false) + 18);
        }, 40));
        const arrW = h.cells.length * cellW + 24;
        if (arrW > w) w = arrW;
      }
      w = Math.ceil(Math.max(200, w));
      if (w > heapInnerW) heapInnerW = w;
      const headH = 30;
      const fieldsH = h.fields.length ? (h.fields.length * rowH + 8) : 0;
      const cellsH = (h.cells && h.cells.length) ? 54 : 0;
      const totalH = headH + Math.max(fieldsH + cellsH, 10);
      return { obj: h, w: w, h: totalH, headH: headH };
    });

    const stackZoneW = stackInnerW + zonePad * 2;
    const heapZoneW = heapInnerW + zonePad * 2;
    const stackX = 0;
    const heapX = stack.length ? (stackZoneW + colGap) : 0;

    // Position Stack frames and collect reference Y coordinates for heap barycenter sorting
    let sy = zoneHeadH + zonePad;
    const stackAnchors = []; // { x, y, ref }
    const refYsByHeapId = Object.create(null);
    const stackFramesPos = stack.map(function (f) {
      const fh = 30 + Math.max(1, f.vars.length) * rowH + 8;
      const pos = { f: f, x: stackX + zonePad, y: sy, w: stackInnerW, h: fh };
      f.vars.forEach(function (v, vi) {
        if (v.ref) {
          const vy = sy + 28 + vi * rowH + 13;
          if (!refYsByHeapId[v.ref]) refYsByHeapId[v.ref] = [];
          refYsByHeapId[v.ref].push(vy);
        }
      });
      sy += fh + frameGap;
      return pos;
    });
    const stackZoneH = stack.length ? (sy - frameGap + zonePad) : 0;

    // Order Heap objects by barycenter Y of referencing Stack variables to minimize pointer crossings
    const orderedHeapSizes = heapSizes.map(function (hs, idx) {
      const ys = refYsByHeapId[hs.obj.id];
      const baryY = (ys && ys.length)
        ? (ys.reduce(function (acc, val) { return acc + val; }, 0) / ys.length)
        : Infinity;
      return { hs: hs, baryY: baryY, origIdx: idx };
    });
    orderedHeapSizes.sort(function (a, b) {
      if (a.baryY !== b.baryY) return a.baryY - b.baryY;
      return a.origIdx - b.origIdx;
    });

    // Position Heap objects
    let hy = zoneHeadH + zonePad;
    const heapById = Object.create(null);
    const heapPos = orderedHeapSizes.map(function (entry) {
      const hs = entry.hs;
      const pos = { obj: hs.obj, x: heapX + zonePad, y: hy, w: heapInnerW, h: hs.h, headH: hs.headH };
      heapById[hs.obj.id] = pos;
      hy += hs.h + objGap;
      return pos;
    });
    const heapZoneH = heap.length ? (hy - objGap + zonePad) : 0;
    const totalZoneH = Math.max(stackZoneH, heapZoneH, 120);

    let zonesSvg = '';
    let nodesSvg = '';
    let pointersSvg = '';

    // Render Stack zone
    if (stack.length) {
      bounds.expand(stackX, 0, stackX + stackZoneW, totalZoneH);
      zonesSvg += '<g class="dg-mem-zone">';
      zonesSvg += '<rect x="' + stackX + '" y="0" width="' + stackZoneW + '" height="' + totalZoneH + '" rx="10" class="dg-group-box"/>';
      zonesSvg += '<text x="' + (stackX + 16) + '" y="24" class="dg-mem-zone-title">STACK · Pile d\'appels</text>';
      zonesSvg += '</g>';

      stackFramesPos.forEach(function (fp) {
        nodesSvg += '<g class="dg-node dg-tone-' + fp.f.tone + '">';
        nodesSvg += '<rect x="' + fp.x + '" y="' + fp.y + '" width="' + fp.w + '" height="' + fp.h + '" rx="6" class="dg-box"/>';
        nodesSvg += '<text x="' + (fp.x + 12) + '" y="' + (fp.y + 20) + '" class="dg-title">' + escapeXml(fp.f.frame) + '</text>';
        nodesSvg += '<line x1="' + fp.x + '" y1="' + (fp.y + 28) + '" x2="' + (fp.x + fp.w) + '" y2="' + (fp.y + 28) + '" class="dg-divider"/>';
        fp.f.vars.forEach(function (v, vi) {
          const ry = fp.y + 28 + vi * rowH;
          if (vi > 0) {
            nodesSvg += '<line x1="' + (fp.x + 8) + '" y1="' + ry + '" x2="' + (fp.x + fp.w - 8) + '" y2="' + ry + '" class="dg-divider" opacity="0.5"/>';
          }
          const leftTxt = (v.type ? v.type + ' ' : '') + v.name;
          nodesSvg += '<text x="' + (fp.x + 12) + '" y="' + (ry + 18) + '" class="dg-item">' + escapeXml(leftTxt) + '</text>';
          if (v.ref && heapById[v.ref]) {
            const dotX = fp.x + fp.w - 16;
            const dotY = ry + 13;
            nodesSvg += '<circle cx="' + dotX + '" cy="' + dotY + '" r="4" class="dg-mem-dot"/>';
            stackAnchors.push({ x: dotX, y: dotY, ref: v.ref, fromHeap: false });
          } else {
            nodesSvg += '<text x="' + (fp.x + fp.w - 12) + '" y="' + (ry + 18) + '" text-anchor="end" class="dg-mem-val">' + escapeXml(v.value || 'null') + '</text>';
          }
        });
        nodesSvg += '</g>';
      });
    }

    // Render Heap zone
    if (heap.length) {
      bounds.expand(heapX, 0, heapX + heapZoneW, totalZoneH);
      zonesSvg += '<g class="dg-mem-zone">';
      zonesSvg += '<rect x="' + heapX + '" y="0" width="' + heapZoneW + '" height="' + totalZoneH + '" rx="10" class="dg-group-box"/>';
      zonesSvg += '<text x="' + (heapX + 16) + '" y="24" class="dg-mem-zone-title">HEAP · Mémoire tas</text>';
      zonesSvg += '</g>';

      heapPos.forEach(function (hp) {
        const o = hp.obj;
        nodesSvg += '<g class="dg-node dg-tone-' + o.tone + '">';
        nodesSvg += '<rect x="' + hp.x + '" y="' + hp.y + '" width="' + hp.w + '" height="' + hp.h + '" rx="6" class="dg-box"/>';
        nodesSvg += '<text x="' + (hp.x + 12) + '" y="' + (hp.y + 20) + '" class="dg-title">' + escapeXml(o.type) + '</text>';
        if (o.address) {
          nodesSvg += '<text x="' + (hp.x + hp.w - 12) + '" y="' + (hp.y + 20) + '" text-anchor="end" class="dg-sub">' + escapeXml(o.address) + '</text>';
        }
        let curY = hp.y + hp.headH;
        if (o.fields.length) {
          nodesSvg += '<line x1="' + hp.x + '" y1="' + curY + '" x2="' + (hp.x + hp.w) + '" y2="' + curY + '" class="dg-divider"/>';
          o.fields.forEach(function (fld, fi) {
            const ry = curY + fi * rowH;
            if (fi > 0) {
              nodesSvg += '<line x1="' + (hp.x + 8) + '" y1="' + ry + '" x2="' + (hp.x + hp.w - 8) + '" y2="' + ry + '" class="dg-divider" opacity="0.5"/>';
            }
            nodesSvg += '<text x="' + (hp.x + 12) + '" y="' + (ry + 18) + '" class="dg-item">' + escapeXml(fld.name) + '</text>';
            if (fld.ref && heapById[fld.ref]) {
              const dotX = hp.x + hp.w - 16;
              const dotY = ry + 13;
              nodesSvg += '<circle cx="' + dotX + '" cy="' + dotY + '" r="4" class="dg-mem-dot"/>';
              stackAnchors.push({ x: dotX, y: dotY, ref: fld.ref, fromHeap: true });
            } else if (fld.value) {
              nodesSvg += '<text x="' + (hp.x + hp.w - 12) + '" y="' + (ry + 18) + '" text-anchor="end" class="dg-mem-val">' + escapeXml(fld.value) + '</text>';
            }
          });
          curY += o.fields.length * rowH + 8;
        }
        if (o.cells && o.cells.length) {
          nodesSvg += '<line x1="' + hp.x + '" y1="' + curY + '" x2="' + (hp.x + hp.w) + '" y2="' + curY + '" class="dg-divider"/>';
          const arrPad = 12;
          const cellW = Math.floor((hp.w - arrPad * 2) / o.cells.length);
          const cy = curY + 18;
          o.cells.forEach(function (cell, ci) {
            const cx = hp.x + arrPad + ci * cellW;
            nodesSvg += '<text x="' + Math.round(cx + cellW / 2) + '" y="' + (cy - 4) + '" text-anchor="middle" class="dg-sub">[' + ci + ']</text>';
            nodesSvg += '<rect x="' + cx + '" y="' + cy + '" width="' + cellW + '" height="24" class="dg-mem-cell"/>';
            nodesSvg += '<text x="' + Math.round(cx + cellW / 2) + '" y="' + (cy + 16) + '" text-anchor="middle" class="dg-mem-val">' + escapeXml(cell.value) + '</text>';
          });
        }
        nodesSvg += '</g>';
      });
    }

    // Draw reference pointer curves
    let heapArcIdx = 0;
    stackAnchors.forEach(function (a) {
      const target = heapById[a.ref];
      if (!target) return;
      if (!a.fromHeap) {
        const tx = target.x - 3;
        const ty = target.y + Math.round(target.headH / 2);
        const midX = Math.round((a.x + tx) / 2);
        const vSpan = Math.abs(ty - a.y);
        const stagger = Math.min(26, Math.round(vSpan * 0.18)) * (ty >= a.y ? 1 : -1);
        const cp1x = midX - stagger;
        const cp2x = midX + stagger;
        const d = 'M ' + (a.x + 4) + ' ' + a.y + ' C ' + cp1x + ' ' + a.y + ', ' + cp2x + ' ' + ty + ', ' + tx + ' ' + ty;
        pointersSvg += '<path d="' + d + '" class="dg-edge dg-mem-ptr" marker-end="url(#' + uid + '-arrow-accent)"/>';
      } else {
        // Heap-to-heap pointer curving around the right side of the heap zone
        heapArcIdx++;
        const tx = target.x + target.w + 3;
        const ty = target.y + Math.round(target.headH / 2);
        const bowX = heapX + heapZoneW + 24 + heapArcIdx * 16;
        const d = 'M ' + (a.x + 4) + ' ' + a.y + ' C ' + bowX + ' ' + a.y + ', ' + bowX + ' ' + ty + ', ' + tx + ' ' + ty;
        pointersSvg += '<path d="' + d + '" class="dg-edge dg-mem-ptr" marker-end="url(#' + uid + '-arrow-accent)"/>';
        bounds.expand(a.x, Math.min(a.y, ty), bowX + 8, Math.max(a.y, ty));
      }
    });

    const inner =
      makeDefs(uid) +
      '<g class="groups dg-groups">' + zonesSvg + '</g>' +
      '<g class="nodes dg-nodes">' + nodesSvg + '</g>' +
      '<g class="edges dg-edges">' + pointersSvg + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Modèle mémoire Stack & Heap');
  }

  /* ------------------------------------------------------------------------
     9. State Machine / Lifecycle Renderer (`type: state`)
     ------------------------------------------------------------------------ */

  function renderStateDiagram(spec, uid) {
    const states = spec.states || [];
    const trans = spec.transitions || [];
    if (!states.length) return '';

    const selfLoops = [];
    const regularEdges = [];
    trans.forEach(function (t) {
      if (t.from === t.to) selfLoops.push(t);
      else regularEdges.push({ from: t.from, to: t.to, label: t.label, reverseLabel: '', bidirectional: false, dashed: t.dashed, undirected: false });
    });

    const flowSpec = {
      type: 'flow',
      dir: spec.dir || 'LR',
      title: spec.title,
      nodes: states.map(function (s) {
        const shape = s.kind === 'decision' ? 'diamond' : (s.kind === 'history' || s.kind === 'junction' ? 'circle' : 'pill');
        const items = Array.isArray(s.internals) ? s.internals : [];
        return {
          id: s.id,
          label: s.kind === 'history' ? (s.label || 'H') : s.label,
          sub: s.sub ? [s.sub] : [],
          items: items,
          note: '',
          tone: s.tone,
          shape: shape,
          pos: null,
          _initial: s.initial,
          _final: s.final,
          _kind: s.kind || 'state'
        };
      }),
      edges: regularEdges,
      groups: (Array.isArray(spec.groups) ? spec.groups : []).map(function (g) {
        return { id: g.id, label: g.label, nodes: g.states || [], tone: g.tone || 'muted' };
      })
    };

    const layout = layoutFlow(flowSpec);
    const bounds = createBounds();
    const allNodes = flowSpec.nodes.map(function (n) { return layout.byId[n.id]; });

    // Parallel edge offsets
    const pairGroups = Object.create(null);
    regularEdges.forEach(function (e, idx) {
      const a = e.from < e.to ? e.from : e.to;
      const b = e.from < e.to ? e.to : e.from;
      const key = a + '|' + b;
      if (!pairGroups[key]) pairGroups[key] = [];
      pairGroups[key].push(idx);
    });
    const parallelOffsets = Object.create(null);
    Object.keys(pairGroups).forEach(function (key) {
      const list = pairGroups[key];
      if (list.length <= 1) return;
      list.forEach(function (edgeIdx, slot) {
        parallelOffsets[edgeIdx] = Math.round((slot - (list.length - 1) / 2) * 38);
      });
    });

    const edgePaths = [];
    const labelPills = [];
    regularEdges.forEach(function (e, idx) {
      renderFlowEdge(e, idx, layout, uid, bounds, allNodes, parallelOffsets[idx] || 0, edgePaths, labelPills);
    });

    // Self-loops rendered cleanly above their state node
    selfLoops.forEach(function (sl) {
      const info = layout.byId[sl.from];
      if (!info) return;
      const cx = Math.round(info.x + info.w / 2);
      const yTop = info.y;
      const sx = cx - 18;
      const ex = cx + 18;
      const loopY = yTop - 44;
      const d = 'M ' + sx + ' ' + yTop + ' C ' + (sx - 20) + ' ' + loopY + ', ' + (ex + 20) + ' ' + loopY + ', ' + ex + ' ' + (yTop - 3);
      edgePaths.push('<path d="' + d + '" class="dg-edge"' + (sl.dashed ? ' stroke-dasharray="5 4"' : '') + ' marker-end="url(#' + uid + '-arrow)"/>');
      bounds.expand(sx - 22, loopY - 12, ex + 22, yTop);
      if (sl.label) {
        labelPills.push(renderPill(cx, loopY - 4, sl.label, bounds));
      }
    });

    // Render state pills + initial pseudo-state dot + final double-ring
    let nodesSvg = '';
    allNodes.forEach(function (info) {
      nodesSvg += renderFlowNode(info, bounds);
      if (info.node._final) {
        const rx = Math.round((info.h - 8) / 2);
        nodesSvg += '<rect x="' + (info.x + 4) + '" y="' + (info.y + 4) + '" width="' + (info.w - 8) + '" height="' + (info.h - 8) + '" rx="' + rx + '" class="dg-state-final-ring"/>';
      }
      if (info.node._initial) {
        if (layout.isLR) {
          const dotX = info.x - 42;
          const dotY = Math.round(info.y + info.h / 2);
          nodesSvg += '<circle cx="' + dotX + '" cy="' + dotY + '" r="6" class="dg-state-init"/>';
          edgePaths.push('<line x1="' + (dotX + 6) + '" y1="' + dotY + '" x2="' + (info.x - 3) + '" y2="' + dotY + '" class="dg-edge" marker-end="url(#' + uid + '-arrow)"/>');
          bounds.expand(dotX - 8, dotY - 8, info.x, dotY + 8);
        } else {
          const dotX = Math.round(info.x + info.w / 2);
          const dotY = info.y - 36;
          nodesSvg += '<circle cx="' + dotX + '" cy="' + dotY + '" r="6" class="dg-state-init"/>';
          edgePaths.push('<line x1="' + dotX + '" y1="' + (dotY + 6) + '" x2="' + dotX + '" y2="' + (info.y - 3) + '" class="dg-edge" marker-end="url(#' + uid + '-arrow)"/>');
          bounds.expand(dotX - 8, dotY - 8, dotX + 8, info.y);
        }
      }
    });

    // Render composite super-state groups if present
    let groupsSvg = '';
    (flowSpec.groups || []).forEach(function (g) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      (g.nodes || []).forEach(function (nid) {
        const info = layout.byId[nid];
        if (!info) return;
        minX = Math.min(minX, info.x);
        minY = Math.min(minY, info.y);
        maxX = Math.max(maxX, info.x + info.w);
        maxY = Math.max(maxY, info.y + info.h);
      });
      if (!isFinite(minX)) return;
      const pad = 20;
      const topPad = g.label ? 36 : 20;
      const gx = minX - pad;
      const gy = minY - topPad;
      const gw = (maxX - minX) + pad * 2;
      const gh = (maxY - minY) + topPad + pad;
      groupsSvg += '<g class="dg-group dg-tone-' + normalizeTone(g.tone) + '">';
      groupsSvg += '<rect x="' + gx + '" y="' + gy + '" width="' + gw + '" height="' + gh + '" rx="10" class="dg-group-box"/>';
      if (g.label) {
        groupsSvg += '<text x="' + (gx + 12) + '" y="' + (gy + 20) + '" text-anchor="start" class="dg-uml-stereo">' + escapeXml(g.label) + '</text>';
      }
      groupsSvg += '</g>';
      bounds.expand(gx, gy, gx + gw, gy + gh);
    });

    const inner =
      makeDefs(uid) +
      '<g class="groups dg-groups">' + groupsSvg + '</g>' +
      '<g class="edges dg-edges">' + edgePaths.join('') + '</g>' +
      '<g class="nodes dg-nodes">' + nodesSvg + '</g>' +
      '<g class="labels dg-labels">' + labelPills.join('') + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Diagramme d\'états');
  }

  /* ------------------------------------------------------------------------
     9b. UML Use Case Diagram Renderer (`type: usecase`)
     ------------------------------------------------------------------------ */

  function renderUseCaseDiagram(spec, uid) {
    const actors = spec.actors || [];
    const usecases = spec.usecases || [];
    const rels = spec.relations || [];
    if (!usecases.length && !actors.length) return '';

    const bounds = createBounds();
    const leftActors = actors.filter(function (a) { return a.role !== 'secondary'; });
    const rightActors = actors.filter(function (a) { return a.role === 'secondary'; });

    const ucCols = usecases.length >= 6 ? 2 : 1;
    const ucMetrics = usecases.map(function (u) {
      const tw = measureText(u.label, 12.5, false, true);
      const rx = Math.max(66, Math.min(138, Math.ceil(tw / 2 + 24)));
      const ry = 24;
      return { u: u, rx: rx, ry: ry, cx: 0, cy: 0 };
    });

    const colMaxRx = [0, 0];
    const perCol = Math.ceil(ucMetrics.length / ucCols);
    ucMetrics.forEach(function (um, i) {
      const col = ucCols === 2 && i >= perCol ? 1 : 0;
      um.col = col;
      if (um.rx > colMaxRx[col]) colMaxRx[col] = um.rx;
    });

    const colGapX = 96;
    const rowGapY = 66;
    const sysPadX = 36;
    const sysTop = 44;
    const sysPadBot = 28;
    const leftActorX = leftActors.length ? 64 : 0;
    const sysX = leftActors.length ? 185 : 24;
    const sysW = ucCols === 2
      ? (sysPadX * 2 + colMaxRx[0] * 2 + colGapX + colMaxRx[1] * 2)
      : (sysPadX * 2 + Math.max(150, colMaxRx[0] * 2));
    const maxRows = Math.max(1, perCol);
    const sysH = sysTop + maxRows * rowGapY + sysPadBot;

    const colCurRow = [0, 0];
    const posById = Object.create(null);
    ucMetrics.forEach(function (um) {
      const c = um.col;
      const r = colCurRow[c]++;
      um.cx = c === 0
        ? (sysX + sysPadX + colMaxRx[0])
        : (sysX + sysPadX + colMaxRx[0] * 2 + colGapX + colMaxRx[1]);
      um.cy = sysTop + 34 + r * rowGapY;
      posById[um.u.id] = { x: um.cx, y: um.cy, rx: um.rx, ry: um.ry, kind: 'uc' };
    });

    const rightActorX = sysX + sysW + 115;
    function placeActors(list, ax) {
      const n = list.length;
      if (!n) return;
      const step = Math.max(84, Math.floor((sysH - 40) / Math.max(1, n)));
      const startY = Math.round(sysTop + (sysH - sysTop - (n - 1) * step) / 2);
      list.forEach(function (a, i) {
        posById[a.id] = { x: ax, y: startY + i * step, rx: 32, ry: 30, kind: 'actor', actor: a };
      });
    }
    placeActors(leftActors, leftActorX);
    placeActors(rightActors, rightActorX);

    // System boundary box
    let sysSvg = '<g class="dg-uc-system">';
    sysSvg += '<rect x="' + sysX + '" y="10" width="' + sysW + '" height="' + sysH + '" rx="8" class="dg-group-box"/>';
    sysSvg += '<text x="' + Math.round(sysX + sysW / 2) + '" y="32" text-anchor="middle" class="dg-title">' + escapeXml(spec.system || spec.title || 'Système') + '</text>';
    sysSvg += '</g>';
    bounds.expand(sysX, 10, sysX + sysW, 10 + sysH);

    // Relations
    let edgesSvg = '';
    let labelsSvg = '';
    rels.forEach(function (r, idx) {
      const a = posById[r.from];
      const b = posById[r.to];
      if (!a || !b) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / dist;
      const uy = dy / dist;

      const x1 = Math.round(a.x + ux * (a.kind === 'uc' ? a.rx : 26));
      const y1 = Math.round(a.y + uy * (a.kind === 'uc' ? a.ry : 22));
      const x2 = Math.round(b.x - ux * (b.kind === 'uc' ? b.rx + 2 : 28));
      const y2 = Math.round(b.y - uy * (b.kind === 'uc' ? b.ry + 2 : 24));

      const isDashed = r.kind === 'include' || r.kind === 'extend' || r.kind === 'dependency';
      const dashAttr = isDashed ? ' stroke-dasharray="5 4"' : '';
      let marker = '';
      if (r.kind === 'generalization') marker = ' marker-end="url(#' + uid + '-triangle-hollow)"';
      else if (isDashed) marker = ' marker-end="url(#' + uid + '-arrow-open)"';

      // Slight curve when connecting two usecases in the same column
      let d;
      let px = Math.round((x1 + x2) / 2);
      let py = Math.round((y1 + y2) / 2);
      if (a.kind === 'uc' && b.kind === 'uc' && Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) > rowGapY + 10) {
        const bend = a.x + a.rx + 32 + (idx % 3) * 14;
        d = 'M ' + (a.x + a.rx) + ' ' + a.y + ' Q ' + bend + ' ' + py + ' ' + (b.x + b.rx + 2) + ' ' + b.y;
        px = bend - 8;
      } else {
        d = 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2;
      }
      edgesSvg += '<path d="' + d + '" class="dg-edge"' + dashAttr + marker + '/>';
      bounds.expand(Math.min(x1, x2, px) - 10, Math.min(y1, y2, py) - 10, Math.max(x1, x2, px) + 10, Math.max(y1, y2, py) + 10);

      let lbl = r.label || '';
      if (!lbl && (r.kind === 'include' || r.kind === 'extend')) lbl = '«' + r.kind + '»';
      if (lbl) {
        labelsSvg += renderPill(px, py, lbl, bounds);
      }
    });

    // Use case ovals
    let nodesSvg = '';
    ucMetrics.forEach(function (um) {
      nodesSvg += '<g class="dg-node dg-uc-oval dg-tone-' + um.u.tone + '">';
      nodesSvg += '<ellipse cx="' + um.cx + '" cy="' + um.cy + '" rx="' + um.rx + '" ry="' + um.ry + '" class="dg-box"/>';
      nodesSvg += '<text x="' + um.cx + '" y="' + (um.cy + 4) + '" text-anchor="middle" class="dg-title">' + escapeXml(um.u.label) + '</text>';
      nodesSvg += '</g>';
      bounds.expand(um.cx - um.rx, um.cy - um.ry, um.cx + um.rx, um.cy + um.ry);
    });

    // Actors (stickman or «actor» box for non-human systems)
    actors.forEach(function (a) {
      const p = posById[a.id];
      if (!p) return;
      const lw = measureText(a.label, 12, false, true);
      nodesSvg += '<g class="dg-node dg-uc-actor dg-tone-' + a.tone + '">';
      if (a.nonHuman) {
        const bw = Math.max(96, lw + 22);
        const bh = 42;
        const bx = Math.round(p.x - bw / 2);
        const by = Math.round(p.y - bh / 2);
        nodesSvg += '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" rx="4" class="dg-box"/>';
        nodesSvg += '<text x="' + p.x + '" y="' + (by + 16) + '" text-anchor="middle" class="dg-uml-stereo">«actor»</text>';
        nodesSvg += '<text x="' + p.x + '" y="' + (by + 33) + '" text-anchor="middle" class="dg-title">' + escapeXml(a.label) + '</text>';
        bounds.expand(bx, by, bx + bw, by + bh);
      } else {
        const ay = p.y - 24;
        nodesSvg += '<circle cx="' + p.x + '" cy="' + (ay + 8) + '" r="7" class="dg-box"/>';
        nodesSvg += '<line x1="' + p.x + '" y1="' + (ay + 15) + '" x2="' + p.x + '" y2="' + (ay + 33) + '" class="dg-edge"/>';
        nodesSvg += '<line x1="' + (p.x - 12) + '" y1="' + (ay + 22) + '" x2="' + (p.x + 12) + '" y2="' + (ay + 22) + '" class="dg-edge"/>';
        nodesSvg += '<line x1="' + p.x + '" y1="' + (ay + 33) + '" x2="' + (p.x - 9) + '" y2="' + (ay + 45) + '" class="dg-edge"/>';
        nodesSvg += '<line x1="' + p.x + '" y1="' + (ay + 33) + '" x2="' + (p.x + 9) + '" y2="' + (ay + 45) + '" class="dg-edge"/>';
        nodesSvg += '<text x="' + p.x + '" y="' + (ay + 61) + '" text-anchor="middle" class="dg-title">' + escapeXml(a.label) + '</text>';
        bounds.expand(p.x - Math.max(24, lw / 2 + 6), ay, p.x + Math.max(24, lw / 2 + 6), ay + 66);
      }
      nodesSvg += '</g>';
    });

    const inner =
      makeDefs(uid) +
      '<g class="groups dg-groups">' + sysSvg + '</g>' +
      '<g class="edges dg-edges">' + edgesSvg + '</g>' +
      '<g class="nodes dg-nodes">' + nodesSvg + '</g>' +
      '<g class="labels dg-labels">' + labelsSvg + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Diagramme de cas d\'utilisation');
  }

  /* ------------------------------------------------------------------------
     9c. UML Package Diagram Renderer (`type: package`)
     ------------------------------------------------------------------------ */

  function renderPackageDiagram(spec, uid) {
    const pkgs = spec.packages || [];
    const deps = spec.dependencies || [];
    if (!pkgs.length) return '';

    const bounds = createBounds();
    const tabH = 22;
    const rowH = 18;
    const padX = 16;

    const metrics = pkgs.map(function (p) {
      const labelW = measureText(p.label, 12.5, false, true);
      let maxW = Math.max(120, labelW + 24);
      (p.items || []).forEach(function (it) {
        const w = measureText(it, 11.5, true, false);
        if (w + padX * 2 > maxW) maxW = w + padX * 2;
      });
      const tabW = Math.min(maxW - 14, Math.max(68, labelW + 20));
      const bodyH = Math.max(46, 16 + (p.items || []).length * rowH + 10);
      return { p: p, w: Math.ceil(maxW), h: tabH + bodyH, tabW: Math.ceil(tabW), bodyH: bodyH, x: 0, y: 0 };
    });

    const byId = Object.create(null);
    const cols = Math.min(3, Math.max(1, metrics.length <= 3 ? metrics.length : Math.ceil(metrics.length / 2)));
    const gapX = 92;
    const gapY = 66;
    const colW = [];
    const rowHeights = [];
    metrics.forEach(function (m, i) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      m.col = c;
      m.row = r;
      colW[c] = Math.max(colW[c] || 0, m.w);
      rowHeights[r] = Math.max(rowHeights[r] || 0, m.h);
    });
    const colX = [];
    let cx = 0;
    for (let c = 0; c < cols; c++) { colX[c] = cx; cx += colW[c] + gapX; }
    const rowY = [];
    let cy = 0;
    for (let r = 0; r < rowHeights.length; r++) { rowY[r] = cy; cy += rowHeights[r] + gapY; }

    metrics.forEach(function (m) {
      m.x = colX[m.col] + Math.round((colW[m.col] - m.w) / 2);
      m.y = rowY[m.row];
      byId[m.p.id] = m;
    });

    let edgesSvg = '';
    let labelsSvg = '';
    deps.forEach(function (d) {
      const a = byId[d.from];
      const b = byId[d.to];
      if (!a || !b) return;
      const ax = a.x + a.w / 2;
      const ay = a.y + tabH + a.bodyH / 2;
      const bx = b.x + b.w / 2;
      const by = b.y + tabH + b.bodyH / 2;
      let x1, y1, x2, y2;
      if (Math.abs(bx - ax) >= Math.abs(by - ay)) {
        const right = bx >= ax;
        x1 = right ? a.x + a.w : a.x;
        y1 = Math.round(ay);
        x2 = right ? b.x - 2 : b.x + b.w + 2;
        y2 = Math.round(by);
      } else {
        const down = by >= ay;
        x1 = Math.round(ax);
        y1 = down ? a.y + a.h : a.y + tabH;
        x2 = Math.round(bx);
        y2 = down ? b.y + tabH - 2 : b.y + b.h + 2;
      }
      const mx = Math.round((x1 + x2) / 2);
      const my = Math.round((y1 + y2) / 2);
      edgesSvg += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="dg-edge" stroke-dasharray="5 4" marker-end="url(#' + uid + '-arrow-open)"/>';
      bounds.expand(Math.min(x1, x2) - 8, Math.min(y1, y2) - 8, Math.max(x1, x2) + 8, Math.max(y1, y2) + 8);
      if (d.label) {
        labelsSvg += renderPill(mx, my, d.label, bounds);
      }
    });

    let nodesSvg = '';
    metrics.forEach(function (m) {
      const x = m.x;
      const y = m.y;
      bounds.expand(x, y, x + m.w, y + m.h);
      nodesSvg += '<g class="dg-node dg-pkg dg-tone-' + m.p.tone + '">';
      // Top-left folder tab
      nodesSvg += '<path d="M ' + x + ' ' + (y + tabH) + ' L ' + x + ' ' + (y + 4) + ' Q ' + x + ' ' + y + ' ' + (x + 4) + ' ' + y + ' L ' + (x + m.tabW - 4) + ' ' + y + ' Q ' + (x + m.tabW) + ' ' + y + ' ' + (x + m.tabW) + ' ' + (y + 4) + ' L ' + (x + m.tabW) + ' ' + (y + tabH) + ' Z" class="dg-uml-head dg-box"/>';
      // Main package body
      nodesSvg += '<rect x="' + x + '" y="' + (y + tabH) + '" width="' + m.w + '" height="' + m.bodyH + '" rx="4" class="dg-box"/>';
      nodesSvg += '<text x="' + (x + 10) + '" y="' + (y + 15) + '" text-anchor="start" class="dg-title">' + escapeXml(m.p.label) + '</text>';
      let iy = y + tabH + 22;
      (m.p.items || []).forEach(function (it) {
        nodesSvg += '<text x="' + (x + padX) + '" y="' + iy + '" text-anchor="start" class="dg-item">' + escapeXml(it) + '</text>';
        iy += rowH;
      });
      nodesSvg += '</g>';
    });

    const inner =
      makeDefs(uid) +
      '<g class="edges dg-edges">' + edgesSvg + '</g>' +
      '<g class="nodes dg-nodes">' + nodesSvg + '</g>' +
      '<g class="labels dg-labels">' + labelsSvg + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Diagramme de packages');
  }

  /* ------------------------------------------------------------------------
     9d. UML Activity Diagram Renderer (`type: activity`)
     ------------------------------------------------------------------------ */

  function renderActivityDiagram(spec, uid) {
    const nodes = spec.nodes || [];
    const edges = spec.edges || [];
    const lanes = spec.lanes || [];
    if (!nodes.length) return '';

    const bounds = createBounds();
    const byId = Object.create(null);

    // Measure each node by kind
    nodes.forEach(function (n, idx) {
      let w = 136, h = 38;
      if (n.kind === 'start' || n.kind === 'end' || n.kind === 'flowend') { w = 24; h = 24; }
      else if (n.kind === 'fork' || n.kind === 'join') { w = 110; h = 8; }
      else if (n.kind === 'decision' || n.kind === 'merge') {
        const lw = n.label ? measureText(n.label, 11.5, false, true) : 0;
        w = n.label ? Math.max(88, Math.min(180, lw + 36)) : 32;
        h = n.label ? 44 : 32;
      } else {
        const lw = measureText(n.label || n.id, 12.5, false, true);
        const extra = (n.kind === 'buffer' || n.kind === 'datastore') ? 16 : 0;
        w = Math.max(116, Math.min(230, lw + 32));
        h = 38 + extra;
      }
      byId[n.id] = { node: n, w: w, h: h, layer: 0, order: idx, x: 0, y: 0 };
    });

    // Topological layers (cycle-safe)
    const outAdj = Object.create(null);
    nodes.forEach(function (n) { outAdj[n.id] = []; });
    edges.forEach(function (e, idx) {
      if (outAdj[e.from]) outAdj[e.from].push({ to: e.to, idx: idx });
    });
    const vis = Object.create(null);
    const back = Object.create(null);
    function dfs(id) {
      vis[id] = 1;
      (outAdj[id] || []).forEach(function (ed) {
        if (vis[ed.to] === 1) back[ed.idx] = true;
        else if (!vis[ed.to]) dfs(ed.to);
      });
      vis[id] = 2;
    }
    nodes.forEach(function (n) { if (!vis[n.id]) dfs(n.id); });
    for (let iter = 0; iter < nodes.length; iter++) {
      let changed = false;
      edges.forEach(function (e, idx) {
        if (back[idx]) return;
        const a = byId[e.from];
        const b = byId[e.to];
        if (a && b && b.layer < a.layer + 1) { b.layer = a.layer + 1; changed = true; }
      });
      if (!changed) break;
    }

    let lanesSvg = '';
    const rowGap = 52;
    if (lanes.length) {
      const laneIdx = Object.create(null);
      lanes.forEach(function (l, i) { laneIdx[l.id] = i; });
      const laneW = lanes.map(function (l) { return Math.max(190, measureText(l.label, 12.5, false, true) + 36); });
      nodes.forEach(function (n) {
        const info = byId[n.id];
        const li = laneIdx[n.lane] != null ? laneIdx[n.lane] : 0;
        info.laneIdx = li;
        if (info.w + 40 > laneW[li]) laneW[li] = info.w + 40;
      });
      const laneX = [];
      let lx = 0;
      laneW.forEach(function (w) { laneX.push(lx); lx += w; });
      const layerH = [];
      nodes.forEach(function (n) {
        const info = byId[n.id];
        layerH[info.layer] = Math.max(layerH[info.layer] || 0, info.h);
      });
      const layerY = [];
      let ly = 44;
      for (let l = 0; l < layerH.length; l++) {
        layerY[l] = ly;
        ly += (layerH[l] || 36) + rowGap;
      }
      const totalH = Math.max(160, ly + 12);
      // Offset multiple nodes sharing same (lane, layer)
      const cellMap = Object.create(null);
      nodes.forEach(function (n) {
        const info = byId[n.id];
        const key = info.laneIdx + ':' + info.layer;
        const slot = cellMap[key] || 0;
        cellMap[key] = slot + 1;
        info.x = laneX[info.laneIdx] + Math.round((laneW[info.laneIdx] - info.w) / 2);
        info.y = layerY[info.layer] + slot * (info.h + 16);
      });
      lanes.forEach(function (l, i) {
        lanesSvg += '<rect x="' + laneX[i] + '" y="0" width="' + laneW[i] + '" height="' + totalH + '" class="dg-act-lane"/>';
        lanesSvg += '<rect x="' + laneX[i] + '" y="0" width="' + laneW[i] + '" height="30" class="dg-uml-head dg-act-lane-head"/>';
        lanesSvg += '<text x="' + Math.round(laneX[i] + laneW[i] / 2) + '" y="19" text-anchor="middle" class="dg-title">' + escapeXml(l.label) + '</text>';
        bounds.expand(laneX[i], 0, laneX[i] + laneW[i], totalH);
      });
    } else {
      const layers = [];
      nodes.forEach(function (n) {
        const info = byId[n.id];
        if (!layers[info.layer]) layers[info.layer] = [];
        layers[info.layer].push(info);
      });
      const colGap = 44;
      const layerW = layers.map(function (grp) {
        return grp.reduce(function (s, info, i) { return s + info.w + (i ? colGap : 0); }, 0);
      });
      const maxW = layerW.reduce(function (m, v) { return Math.max(m, v); }, 0);
      let y = 12;
      layers.forEach(function (grp, l) {
        let x = Math.round((maxW - layerW[l]) / 2);
        const maxH = grp.reduce(function (m, info) { return Math.max(m, info.h); }, 0);
        grp.forEach(function (info) {
          info.x = x;
          info.y = y + Math.round((maxH - info.h) / 2);
          x += info.w + colGap;
        });
        y += maxH + rowGap;
      });
    }

    // Draw edges
    let edgesSvg = '';
    let labelsSvg = '';
    edges.forEach(function (e) {
      const a = byId[e.from];
      const b = byId[e.to];
      if (!a || !b) return;
      const ax = Math.round(a.x + a.w / 2);
      const ay = Math.round(a.y + a.h / 2);
      const bx = Math.round(b.x + b.w / 2);
      const by = Math.round(b.y + b.h / 2);
      let x1, y1, x2, y2, d, px, py;
      if (by > ay + 8) {
        x1 = ax; y1 = a.y + a.h;
        x2 = bx; y2 = b.y - 2;
        const midY = Math.round((y1 + y2) / 2);
        d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
        px = Math.round((x1 + x2) / 2);
        py = midY;
      } else if (by < ay - 8) {
        // Loop-back edge routed cleanly on the right side
        const gx = Math.max(a.x + a.w, b.x + b.w) + 34;
        x1 = a.x + a.w; y1 = ay;
        x2 = b.x + b.w + 2; y2 = by;
        d = 'M ' + x1 + ' ' + y1 + ' C ' + gx + ' ' + y1 + ', ' + gx + ' ' + y2 + ', ' + x2 + ' ' + y2;
        px = gx - 4;
        py = Math.round((y1 + y2) / 2);
        bounds.expand(gx + 8, Math.min(y1, y2), gx + 12, Math.max(y1, y2));
      } else {
        const right = bx >= ax;
        x1 = right ? a.x + a.w : a.x;
        y1 = ay;
        x2 = right ? b.x - 2 : b.x + b.w + 2;
        y2 = by;
        d = 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2;
        px = Math.round((x1 + x2) / 2);
        py = Math.round((y1 + y2) / 2) - 10;
      }
      const cls = e.exception ? 'dg-edge dg-act-exc' : 'dg-edge';
      const dash = (e.dashed || e.exception) ? ' stroke-dasharray="4 3"' : '';
      edgesSvg += '<path d="' + d + '" class="' + cls + '"' + dash + ' marker-end="url(#' + uid + '-arrow)"/>';
      bounds.expand(Math.min(x1, x2) - 8, Math.min(y1, y2) - 8, Math.max(x1, x2) + 8, Math.max(y1, y2) + 8);
      if (e.label) {
        labelsSvg += renderPill(px, py, e.label, bounds);
      }
    });

    // Draw nodes
    let nodesSvg = '';
    nodes.forEach(function (n) {
      const info = byId[n.id];
      const cx = Math.round(info.x + info.w / 2);
      const cy = Math.round(info.y + info.h / 2);
      bounds.expand(info.x, info.y, info.x + info.w, info.y + info.h);

      nodesSvg += '<g class="dg-node dg-tone-' + n.tone + '">';
      if (n.kind === 'start') {
        nodesSvg += '<circle cx="' + cx + '" cy="' + cy + '" r="8" class="dg-state-init"/>';
      } else if (n.kind === 'end') {
        nodesSvg += '<circle cx="' + cx + '" cy="' + cy + '" r="10" class="dg-box"/>';
        nodesSvg += '<circle cx="' + cx + '" cy="' + cy + '" r="5.5" class="dg-state-init"/>';
      } else if (n.kind === 'flowend') {
        nodesSvg += '<circle cx="' + cx + '" cy="' + cy + '" r="9" class="dg-box"/>';
        nodesSvg += '<path d="M ' + (cx - 6) + ' ' + (cy - 6) + ' L ' + (cx + 6) + ' ' + (cy + 6) + ' M ' + (cx + 6) + ' ' + (cy - 6) + ' L ' + (cx - 6) + ' ' + (cy + 6) + '" class="dg-edge"/>';
      } else if (n.kind === 'fork' || n.kind === 'join') {
        nodesSvg += '<rect x="' + info.x + '" y="' + info.y + '" width="' + info.w + '" height="' + info.h + '" rx="2" class="dg-act-bar"/>';
      } else if (n.kind === 'decision' || n.kind === 'merge') {
        const pts = cx + ',' + info.y + ' ' + (info.x + info.w) + ',' + cy + ' ' + cx + ',' + (info.y + info.h) + ' ' + info.x + ',' + cy;
        nodesSvg += '<polygon points="' + pts + '" class="dg-box"/>';
        if (n.label) {
          nodesSvg += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-sub">' + escapeXml(n.label) + '</text>';
        }
      } else if (n.kind === 'object' || n.kind === 'buffer' || n.kind === 'datastore') {
        nodesSvg += '<rect x="' + info.x + '" y="' + info.y + '" width="' + info.w + '" height="' + info.h + '" rx="2" class="dg-box"/>';
        if (n.kind === 'buffer' || n.kind === 'datastore') {
          const st = n.kind === 'buffer' ? '«centralBuffer»' : '«data store»';
          nodesSvg += '<text x="' + cx + '" y="' + (info.y + 16) + '" text-anchor="middle" class="dg-uml-stereo">' + st + '</text>';
          nodesSvg += '<text x="' + cx + '" y="' + (info.y + 36) + '" text-anchor="middle" class="dg-title">' + escapeXml(n.label) + '</text>';
        } else {
          nodesSvg += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-title">' + escapeXml(n.label) + '</text>';
        }
      } else {
        nodesSvg += '<rect x="' + info.x + '" y="' + info.y + '" width="' + info.w + '" height="' + info.h + '" rx="14" class="dg-box"/>';
        nodesSvg += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-title">' + escapeXml(n.label) + '</text>';
      }
      nodesSvg += '</g>';
    });

    const inner =
      makeDefs(uid) +
      '<g class="groups dg-groups">' + lanesSvg + '</g>' +
      '<g class="edges dg-edges">' + edgesSvg + '</g>' +
      '<g class="nodes dg-nodes">' + nodesSvg + '</g>' +
      '<g class="labels dg-labels">' + labelsSvg + '</g>';
    return wrapSvg(inner, bounds, 24, spec.title || 'Diagramme d\'activités');
  }

  /* ------------------------------------------------------------------------
     10. Public API
     ------------------------------------------------------------------------ */

  function render(source) {
    const spec = parseSpec(source);
    if (!spec) return '';
    const uid = 'dg-' + (++instanceCounter);
    if (spec.type === 'nested') return renderNested(spec);
    if (spec.type === 'tree') return renderTree(spec);
    if (spec.type === 'sequence') return renderSequence(spec, uid);
    if (spec.type === 'class') return renderClassDiagram(spec, uid);
    if (spec.type === 'memory') return renderMemory(spec, uid);
    if (spec.type === 'state') return renderStateDiagram(spec, uid);
    if (spec.type === 'usecase') return renderUseCaseDiagram(spec, uid);
    if (spec.type === 'package') return renderPackageDiagram(spec, uid);
    if (spec.type === 'activity') return renderActivityDiagram(spec, uid);
    return renderFlow(spec, uid);
  }

  /* ------------------------------------------------------------------------
     Contr\u00f4les de zoom (navigateur uniquement) : boutons - / + / Ajuster inject\u00e9s dans
     chaque .diagram-head et dans l'en-t\u00eate du modal \u00ab Agrandir \u00bb. Aucune d\u00e9pendance
     avec markdown.js / ai-tutor.js : un MutationObserver ajoute les boutons, un seul
     \u00e9couteur de clic d\u00e9l\u00e9gu\u00e9 les pilote.
     ------------------------------------------------------------------------ */
  function installZoomControls() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined' || !document.addEventListener) return;
    const TOOLS_HTML =
      '<span class="diagram-tools" role="group" aria-label="Zoom du sch\u00e9ma">' +
        '<button class="diagram-zoom-btn diagram-tool-btn" type="button" data-diagram-step="-1" title="R\u00e9duire" aria-label="R\u00e9duire le sch\u00e9ma">' +
          '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
        '</button>' +
        '<button class="diagram-zoom-btn diagram-tool-btn" type="button" data-diagram-step="1" title="Zoomer" aria-label="Zoomer sur le sch\u00e9ma">' +
          '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
        '</button>' +
        '<button class="diagram-zoom-btn diagram-tool-btn" type="button" data-diagram-fit title="Ajuster \u00e0 la zone" aria-label="Ajuster le sch\u00e9ma \u00e0 la zone">' +
          '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><circle cx="12" cy="12" r="2"/></svg>' +
        '</button>' +
      '</span>';

    const EXPORT_HTML =
      '<div class="diagram-export">' +
        '<div class="diagram-export-menu" hidden role="menu">' +
          '<button type="button" class="diagram-export-opt" role="menuitem" data-diagram-export="svg">SVG</button>' +
          '<button type="button" class="diagram-export-opt" role="menuitem" data-diagram-export="png">PNG</button>' +
        '</div>' +
        '<button type="button" class="diagram-zoom-btn diagram-export-btn" data-diagram-export-toggle title="Enregistrer le sch\u00e9ma (SVG / PNG)" aria-label="Enregistrer le sch\u00e9ma" aria-haspopup="true" aria-expanded="false">' +
          '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' +
        '</button>' +
      '</div>';

    function slugFilename(title) {
      return String(title || 'schema')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'schema';
    }

    function buildStandaloneSvg(svgEl) {
      const vb = (svgEl.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
      const rect = svgEl.getBoundingClientRect();
      const w = (vb.length === 4 && vb[2] > 0) ? vb[2] : Math.max(320, Math.round(rect.width || 600));
      const h = (vb.length === 4 && vb[3] > 0) ? vb[3] : Math.max(180, Math.round(rect.height || 300));
      const clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', String(w));
      clone.setAttribute('height', String(h));
      clone.removeAttribute('style');

      // Inline computed styles so exported SVG/PNG matches active theme
      const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline'];
      const origNodes = svgEl.querySelectorAll('*');
      const cloneNodes = clone.querySelectorAll('*');
      for (let i = 0; i < origNodes.length && i < cloneNodes.length; i++) {
        const cs = window.getComputedStyle(origNodes[i]);
        let styleStr = '';
        for (let p = 0; p < props.length; p++) {
          const val = cs.getPropertyValue(props[p]);
          if (val) styleStr += props[p] + ':' + val + ';';
        }
        if (styleStr) cloneNodes[i].setAttribute('style', styleStr);
      }

      const bgColor = window.getComputedStyle(svgEl.closest('.diagram-block, .diagram-modal-card') || document.body).backgroundColor || '#ffffff';
      const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bgRect.setAttribute('x', String(vb.length === 4 ? vb[0] : 0));
      bgRect.setAttribute('y', String(vb.length === 4 ? vb[1] : 0));
      bgRect.setAttribute('width', String(w));
      bgRect.setAttribute('height', String(h));
      bgRect.setAttribute('fill', bgColor);
      clone.insertBefore(bgRect, clone.firstChild);

      const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
      return { xml: xml, width: w, height: h };
    }

    function triggerDownload(url, filename) {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    function exportDiagram(svgEl, format, title) {
      const built = buildStandaloneSvg(svgEl);
      const base = slugFilename(title);
      if (format === 'svg') {
        const blob = new Blob([built.xml], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        triggerDownload(url, base + '.svg');
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        return;
      }
      const scale = 2;
      const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(built.xml);
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(built.width * scale);
        canvas.height = Math.round(built.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, built.width, built.height);
        const pngUrl = canvas.toDataURL('image/png');
        triggerDownload(pngUrl, base + '.png');
      };
      img.src = svgUrl;
    }

    function closeExportMenus(except) {
      Array.prototype.forEach.call(document.querySelectorAll('.diagram-export.is-open'), function (wrap) {
        if (wrap === except) return;
        wrap.classList.remove('is-open');
        const m = wrap.querySelector('.diagram-export-menu');
        const b = wrap.querySelector('[data-diagram-export-toggle]');
        if (m) m.hidden = true;
        if (b) b.setAttribute('aria-expanded', 'false');
      });
    }

    function enhance(root) {
      if (!root || !root.querySelectorAll) return;
      const heads = [];
      if (root.matches && (root.matches('.diagram-head') || root.matches('.diagram-modal-head'))) heads.push(root);
      Array.prototype.forEach.call(root.querySelectorAll('.diagram-head, .diagram-modal-head'), function (h) { heads.push(h); });
      heads.forEach(function (head) {
        if (head.closest && head.closest('[data-diagram-managed]')) return;
        if (head.querySelector('.diagram-tools')) return;
        const anchor = head.querySelector('.diagram-zoom-btn, [data-diagram-modal-close]');
        const holder = document.createElement('span');
        holder.innerHTML = TOOLS_HTML;
        const tools = holder.firstChild;
        if (anchor && anchor.parentNode === head) head.insertBefore(tools, anchor);
        else head.appendChild(tools);
      });

      const hosts = [];
      if (root.matches && (root.matches('.diagram-block') || root.matches('.diagram-modal-canvas'))) hosts.push(root);
      Array.prototype.forEach.call(root.querySelectorAll('.diagram-block, .diagram-modal-canvas'), function (el) { hosts.push(el); });
      hosts.forEach(function (host) {
        if (host.closest && host.closest('[data-diagram-managed]')) return;
        if (host.querySelector(':scope > .diagram-export')) return;
        const holder = document.createElement('div');
        holder.innerHTML = EXPORT_HTML;
        host.appendChild(holder.firstChild);
      });
    }

    function applyZoom(svg, factor) {
      const vb = (svg.getAttribute('viewBox') || '').split(/\s+/).map(Number);
      const vw = vb[2] || svg.getBoundingClientRect().width || 1;
      let current = parseFloat(svg.getAttribute('data-dg-zoom'));
      if (!isFinite(current)) current = (svg.getBoundingClientRect().width || vw) / vw;
      const next = Math.min(3, Math.max(MIN_READABLE_SCALE, current * factor));
      svg.setAttribute('data-dg-zoom', String(next));
      svg.style.width = Math.round(vw * next) + 'px';
      svg.style.maxWidth = 'none';
      svg.style.minWidth = '0';
    }

    function fit(svg) {
      svg.removeAttribute('data-dg-zoom');
      svg.style.width = '';
      svg.style.maxWidth = '';
      svg.style.minWidth = '';
      const canvas = svg.parentElement;
      if (canvas) { canvas.scrollLeft = 0; canvas.scrollTop = 0; }
    }

    let modalEl = null;
    function closeModal() {
      if (!modalEl || modalEl.hidden) return;
      modalEl.hidden = true;
      const body = modalEl.querySelector('.diagram-modal-canvas');
      if (body) body.innerHTML = '';
    }
    function openModal(svgNode, titleText) {
      if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.className = 'diagram-modal';
        modalEl.hidden = true;
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.innerHTML =
          '<div class="diagram-modal-card">' +
            '<div class="diagram-modal-head">' +
              '<span class="diagram-modal-title"></span>' +
              '<button class="icon-btn xs" type="button" data-diagram-modal-close aria-label="Fermer" title="Fermer (Échap)">' +
                '<svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
              '</button>' +
            '</div>' +
            '<div class="diagram-modal-canvas"></div>' +
          '</div>';
        modalEl.addEventListener('click', function (ev) {
          if (ev.target === modalEl || (ev.target.closest && ev.target.closest('[data-diagram-modal-close]'))) {
            closeModal();
          }
        });
        document.addEventListener('keydown', function (ev) {
          if (ev.key === 'Escape' && modalEl && !modalEl.hidden) closeModal();
        });
        document.body.appendChild(modalEl);
        enhance(modalEl);
      }
      const titleEl = modalEl.querySelector('.diagram-modal-title');
      const canvasEl = modalEl.querySelector('.diagram-modal-canvas');
      if (titleEl) titleEl.textContent = titleText || 'Schéma';
      if (canvasEl) {
        const keepExport = canvasEl.querySelector(':scope > .diagram-export');
        canvasEl.innerHTML = '';
        const clone = svgNode.cloneNode(true);
        fit(clone);
        canvasEl.appendChild(clone);
        if (keepExport) canvasEl.appendChild(keepExport);
        else enhance(canvasEl);
      }
      modalEl.hidden = false;
    }

    document.addEventListener('click', function (ev) {
      const target = ev.target;
      if (!target || !target.closest) return;

      const exportToggle = target.closest('[data-diagram-export-toggle]');
      if (exportToggle) {
        const wrap = exportToggle.closest('.diagram-export');
        const menu = wrap && wrap.querySelector('.diagram-export-menu');
        if (wrap && menu) {
          const open = menu.hidden;
          closeExportMenus(wrap);
          menu.hidden = !open;
          wrap.classList.toggle('is-open', open);
          exportToggle.setAttribute('aria-expanded', String(open));
        }
        return;
      }

      const exportOpt = target.closest('[data-diagram-export]');
      if (exportOpt) {
        const fmt = exportOpt.getAttribute('data-diagram-export');
        const scope = exportOpt.closest('.diagram-block, .diagram-modal-card');
        const svgEl = scope ? scope.querySelector('svg.diagram-svg') : null;
        const tEl = scope ? scope.querySelector('.diagram-title, .diagram-modal-title') : null;
        closeExportMenus();
        if (svgEl) exportDiagram(svgEl, fmt, tEl ? tEl.textContent : 'schema');
        return;
      }

      if (!target.closest('.diagram-export')) closeExportMenus();

      const zoomBtn = target.closest('[data-diagram-zoom]');
      if (zoomBtn && !zoomBtn.closest('#ai-messages')) {
        const block = zoomBtn.closest('.diagram-block');
        const svgEl = block ? block.querySelector('svg.diagram-svg') : null;
        if (svgEl) {
          const tEl = block.querySelector('.diagram-title');
          openModal(svgEl, tEl ? tEl.textContent : 'Schéma');
        }
        return;
      }
      const stepBtn = target.closest('[data-diagram-step]');
      const fitBtn = target.closest('[data-diagram-fit]');
      if (!stepBtn && !fitBtn) return;
      const scope = (stepBtn || fitBtn).closest('.diagram-block, .diagram-modal-card');
      const svg = scope ? scope.querySelector('svg.diagram-svg') : null;
      if (!svg) return;
      if (fitBtn) fit(svg);
      else applyZoom(svg, Number(stepBtn.getAttribute('data-diagram-step')) > 0 ? 1.2 : 1 / 1.2);
    });

    const start = function () {
      enhance(document.body);
      new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) enhance(n); });
        });
      }).observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  }

  const api = {
    isStructuredSpec: isStructuredSpec,
    validateSpec: validateSpec,
    parse: parseSpec,
    render: render,
    MIN_READABLE_SCALE: MIN_READABLE_SCALE,
    TARGET_MAX_HEIGHT: TARGET_MAX_HEIGHT
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.JavaAcademyDiagram = api;
  installZoomControls();
})(typeof window !== 'undefined' ? window : globalThis);
