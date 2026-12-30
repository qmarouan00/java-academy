/* ==========================================================================
   Java Studio — Diagramme de Classes UML Interactif en Direct
   Analyse tous les fichiers .java du projet (classes, interfaces, records,
   enums, champs, méthodes, héritage extends, réalisation implements et
   dépendances) et dessine un canevas Pan/Zoom avec navigation vers Monaco.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;

  /** Supprime commentaires et contenus de chaînes tout en conservant les sauts de ligne. */
  function maskCommentsAndStrings(src) {
    let out = '';
    let i = 0;
    const s = String(src || '');
    while (i < s.length) {
      const ch = s[i];
      const next = s[i + 1];
      if (ch === '/' && next === '/') {
        while (i < s.length && s[i] !== '\n') { out += ' '; i++; }
        continue;
      }
      if (ch === '/' && next === '*') {
        out += '  '; i += 2;
        while (i < s.length) {
          if (s[i] === '*' && s[i + 1] === '/') { out += '  '; i += 2; break; }
          out += s[i] === '\n' ? '\n' : ' ';
          i++;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        const q = ch;
        out += ' '; i++;
        while (i < s.length) {
          if (s[i] === '\\') { out += '  '; i += 2; continue; }
          if (s[i] === q) { out += ' '; i++; break; }
          out += s[i] === '\n' ? '\n' : ' ';
          i++;
        }
        continue;
      }
      out += ch;
      i++;
    }
    return out;
  }

  function visibilitySymbol(modStr) {
    if (/\bpublic\b/.test(modStr)) return '+';
    if (/\bprotected\b/.test(modStr)) return '#';
    if (/\bprivate\b/.test(modStr)) return '-';
    return '~';
  }

  function stripGenerics(typeStr) {
    return String(typeStr || '').replace(/<[^>]*>/g, '').replace(/\[\]/g, '').trim();
  }

  function extractReferencedTypeNames(typeStr) {
    const out = [];
    const matches = String(typeStr || '').matchAll(/\b([A-Z][A-Za-z0-9_$]*)\b/g);
    for (const m of matches) out.push(m[1]);
    return out;
  }

  /** Analyse les fichiers .java du projet courant pour en extraire le modèle UML. */
  function parseJavaWorkspaceModel() {
    const filesOrder = (JA.state && JA.state.filesOrder) || [];
    const codeByFile = (JA.state && JA.state.codeByFile) || {};
    const types = [];

    filesOrder.forEach(function (filePath) {
      if (!filePath.endsWith('.java')) return;
      const raw = String(codeByFile[filePath] || '');
      const clean = maskCommentsAndStrings(raw);
      const pkgMatch = clean.match(/^\s*package\s+([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*;/m);
      const pkg = pkgMatch ? pkgMatch[1] : '';

      const lines = clean.split('\n');
      const rawLines = raw.split('\n');
      let braceDepth = 0;
      let currentType = null;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        const lineNum = i + 1;

        if (!currentType) {
          const decl = trimmed.match(/^(?:(?:public|protected|private|abstract|final|static|sealed|non-sealed)\s+)*(class|interface|record|enum)\s+([A-Z][A-Za-z0-9_$]*)(?:\s*<[^>]*>)?(?:\s*\(([^)]*)\))?(.*)$/);
          if (decl && braceDepth === 0) {
            const isAbstract = /\babstract\b/.test(trimmed) && decl[1] === 'class';
            const kind = isAbstract ? 'abstract' : decl[1];
            const name = decl[2];
            const recordParams = decl[3] ? decl[3].trim() : '';
            const restHeader = (decl[4] || '').split('{')[0];
            const extMatch = restHeader.match(/\bextends\s+([A-Za-z0-9_$.<>,\s]+?)(?=\s+(?:implements|permits)\b|$)/);
            const impMatch = restHeader.match(/\bimplements\s+([A-Za-z0-9_$.<>,\s]+?)(?=\s+permits\b|$)/);
            const extRaw = extMatch ? extMatch[1].split(',')[0].trim() : '';
            const impRaw = impMatch ? impMatch[1].split(',').map(function (s) { return stripGenerics(s).split('.').pop(); }).filter(Boolean) : [];
            currentType = {
              id: (pkg ? pkg + '.' : '') + name,
              name: name,
              fqcn: (pkg ? pkg + '.' : '') + name,
              pkg: pkg,
              kind: kind,
              filePath: filePath,
              line: lineNum,
              extendsName: extRaw ? stripGenerics(extRaw).split('.').pop() : '',
              implementsList: impRaw,
              fields: [],
              methods: [],
              startDepth: braceDepth
            };
            if (kind === 'record' && recordParams) {
              recordParams.split(',').forEach(function (p) {
                const pm = p.trim().match(/^(.+?)\s+([a-zA-Z_$][\w$]*)$/);
                if (pm) {
                  currentType.fields.push({ vis: '-', name: pm[2], type: pm[1].trim(), isStatic: false, line: lineNum });
                }
              });
            }
            types.push(currentType);
          }
        } else if (braceDepth === currentType.startDepth + 1) {
          // Membres au niveau 1 de la classe
          if (trimmed && !trimmed.startsWith('@') && !trimmed.startsWith('}')) {
            // Constructeur
            const ctorRe = new RegExp('^(?:(public|protected|private)\\s+)?' + currentType.name + '\\s*\\(([^)]*)\\)');
            const cm = trimmed.match(ctorRe);
            if (cm && !/\bnew\s+/.test(trimmed)) {
              currentType.methods.push({
                vis: visibilitySymbol(cm[1] || ''),
                name: currentType.name,
                params: simplifyParams(cm[2] || ''),
                ret: '',
                isStatic: false,
                isCtor: true,
                line: lineNum
              });
            } else {
              // Méthode
              const mm = trimmed.match(/^((?:(?:public|protected|private|static|final|abstract|synchronized|default|native)\s+)*)(?:<[^>]+>\s+)?([A-Za-z_$][\w$.<>\[\]?,\s]*?)\s+([a-z_$][A-Za-z0-9_$]*)\s*\(([^)]*)\)\s*(?:throws\s+[^{;]+)?(?:[{;]|$)/);
              if (mm && !/^(if|for|while|switch|catch|return|throw|new|else|try)$/.test(mm[3])) {
                currentType.methods.push({
                  vis: visibilitySymbol(mm[1] || ''),
                  name: mm[3],
                  params: simplifyParams(mm[4] || ''),
                  ret: mm[2].trim(),
                  isStatic: /\bstatic\b/.test(mm[1] || ''),
                  isAbstract: /\babstract\b/.test(mm[1] || '') || currentType.kind === 'interface',
                  line: lineNum
                });
              } else if (trimmed.endsWith(';') && trimmed.indexOf('(') === -1) {
                // Champ
                const fm = trimmed.match(/^((?:(?:public|protected|private|static|final|transient|volatile)\s+)*)([A-Za-z_$][\w$.<>\[\]?,\s]*?)\s+([a-zA-Z_$][A-Za-z0-9_$]*)\s*(?:=.*)?;$/);
                if (fm && !/^(package|import|return|throw)$/.test(fm[2].trim())) {
                  currentType.fields.push({
                    vis: visibilitySymbol(fm[1] || ''),
                    name: fm[3],
                    type: fm[2].trim(),
                    isStatic: /\bstatic\b/.test(fm[1] || ''),
                    line: lineNum
                  });
                }
              }
            }
          }
        }

        const opens = (line.match(/\{/g) || []).length;
        const closes = (line.match(/\}/g) || []).length;
        braceDepth = Math.max(0, braceDepth + opens - closes);
        if (currentType && braceDepth <= currentType.startDepth && (opens > 0 || closes > 0)) {
          currentType = null;
        }
        void rawLines;
      }
    });

    // Construire les relations (extends, implements, associations de champs)
    const byName = new Map();
    types.forEach(function (t) { byName.set(t.name, t); });
    const relations = [];
    const seenRel = new Set();

    function addRel(from, to, kind) {
      if (!from || !to || from === to) return;
      const key = from + '->' + to + ':' + kind;
      if (seenRel.has(key)) return;
      seenRel.add(key);
      relations.push({ from: from, to: to, kind: kind });
    }

    types.forEach(function (t) {
      if (t.extendsName && byName.has(t.extendsName)) {
        addRel(t.fqcn, byName.get(t.extendsName).fqcn, 'extends');
      }
      t.implementsList.forEach(function (imp) {
        if (byName.has(imp)) addRel(t.fqcn, byName.get(imp).fqcn, 'implements');
      });
      t.fields.forEach(function (f) {
        extractReferencedTypeNames(f.type).forEach(function (refName) {
          if (byName.has(refName) && refName !== t.name) {
            addRel(t.fqcn, byName.get(refName).fqcn, 'assoc');
          }
        });
      });
    });

    return { types: types, relations: relations };
  }
  JA.parseJavaWorkspaceModel = parseJavaWorkspaceModel;

  function simplifyParams(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    return s.split(',').map(function (p) {
      const parts = p.trim().split(/\s+/);
      return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    }).join(', ');
  }

  /* ------------------------ Rendu Interactif UML 2D ------------------------ */
  JA.createJavaUmlView = function () {
    const host = JA.$('#java-uml');
    const positions = {};
    const view = { x: 16, y: 16, zoom: 1 };
    let fitted = false;
    let expanded = false;
    let lastModel = { types: [], relations: [] };

    function applyTransform() {
      const vp = JA.$('#uml-viewport');
      const canvas = JA.$('#uml-canvas');
      const hud = JA.$('#uml-zoom-hud');
      if (vp) vp.style.transform = 'translate3d(' + view.x.toFixed(1) + 'px,' + view.y.toFixed(1) + 'px,0) scale(' + view.zoom.toFixed(3) + ')';
      if (canvas) {
        const step = Math.max(8, 18 * view.zoom);
        canvas.style.backgroundSize = step.toFixed(1) + 'px ' + step.toFixed(1) + 'px';
        canvas.style.backgroundPosition = view.x.toFixed(1) + 'px ' + view.y.toFixed(1) + 'px';
      }
      if (hud) hud.textContent = Math.round(view.zoom * 100) + '%';
    }

    function fitView() {
      const canvas = JA.$('#uml-canvas');
      const stage = JA.$('#uml-stage');
      if (!canvas || !stage || canvas.clientWidth < 40 || canvas.clientHeight < 40) return;
      const cards = JA.$$('.uml-card', stage);
      if (!cards.length) return;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      cards.forEach(function (c) {
        const x = parseFloat(c.style.left) || 0;
        const y = parseFloat(c.style.top) || 0;
        const w = c.offsetWidth || 240;
        const h = c.offsetHeight || 120;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x + w > maxX) maxX = x + w;
        if (y + h > maxY) maxY = y + h;
      });
      const pad = 32;
      const contentW = Math.max(200, (maxX - minX) + pad * 2);
      const contentH = Math.max(140, (maxY - minY) + pad * 2);
      const z = JA.clamp(Math.min(canvas.clientWidth / contentW, canvas.clientHeight / contentH, 1), 0.35, 1.1);
      view.zoom = z;
      view.x = (canvas.clientWidth - contentW * z) / 2 - (minX - pad) * z;
      view.y = (canvas.clientHeight - contentH * z) / 2 - (minY - pad) * z;
      fitted = true;
      applyTransform();
    }

    function zoomBy(factor, cx, cy) {
      const canvas = JA.$('#uml-canvas');
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const px = cx !== undefined ? (cx - rect.left) : rect.width / 2;
      const py = cy !== undefined ? (cy - rect.top) : rect.height / 2;
      const nextZ = JA.clamp(view.zoom * factor, 0.3, 2.0);
      const scale = nextZ / view.zoom;
      view.x = px - (px - view.x) * scale;
      view.y = py - (py - view.y) * scale;
      view.zoom = nextZ;
      applyTransform();
    }

    function computeDefaultPositions(types) {
      const cols = types.length >= 6 ? 3 : Math.max(1, Math.min(2, types.length));
      const colY = [];
      for (let c = 0; c < cols; c++) colY.push(24);
      const colW = 286;
      const out = {};
      types.forEach(function (t) {
        let best = 0;
        for (let c = 1; c < cols; c++) if (colY[c] < colY[best]) best = c;
        out[t.fqcn] = { x: 24 + best * colW, y: colY[best] };
        const estH = 56 + (Math.min(t.fields.length, 8) + Math.min(t.methods.length, 8)) * 21 + 32;
        colY[best] += estH;
      });
      return out;
    }

    function drawConnectors() {
      const stage = JA.$('#uml-stage');
      const svg = JA.$('#uml-svg');
      if (!stage || !svg) return;
      const cards = {};
      let minX = 0, minY = 0, maxX = 640, maxY = 300;
      JA.$$('.uml-card', stage).forEach(function (card) {
        const id = card.dataset.umlType;
        const x = parseFloat(card.style.left) || 0;
        const y = parseFloat(card.style.top) || 0;
        const w = card.offsetWidth || 244;
        const h = card.offsetHeight || 110;
        cards[id] = { x: x, y: y, w: w, h: h };
        if (x - 80 < minX) minX = x - 80;
        if (y - 80 < minY) minY = y - 80;
        if (x + w + 80 > maxX) maxX = x + w + 80;
        if (y + h + 80 > maxY) maxY = y + h + 80;
      });

      const svgW = Math.max(300, Math.round(maxX - minX));
      const svgH = Math.max(200, Math.round(maxY - minY));
      stage.style.width = Math.round(Math.max(640, maxX)) + 'px';
      stage.style.height = Math.round(Math.max(300, maxY)) + 'px';
      svg.style.left = Math.round(minX) + 'px';
      svg.style.top = Math.round(minY) + 'px';
      svg.setAttribute('width', String(svgW));
      svg.setAttribute('height', String(svgH));
      svg.setAttribute('viewBox', Math.round(minX) + ' ' + Math.round(minY) + ' ' + svgW + ' ' + svgH);

      const defs =
        '<defs>' +
          '<marker id="uml-inherit" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">' +
            '<path d="M 1 1 L 11 6 L 1 11 Z" class="uml-marker-hollow"/>' +
          '</marker>' +
          '<marker id="uml-assoc" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse">' +
            '<path d="M 2 2 L 10 6 L 2 10" class="uml-marker-open"/>' +
          '</marker>' +
        '</defs>';

      let paths = '';
      lastModel.relations.forEach(function (r, idx) {
        const a = cards[r.from];
        const b = cards[r.to];
        if (!a || !b) return;
        const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
        const bx = b.x + b.w / 2, by = b.y + b.h / 2;
        let x1, y1, x2, y2;
        if (Math.abs(bx - ax) >= Math.abs(by - ay)) {
          x1 = bx >= ax ? a.x + a.w : a.x;
          x2 = bx >= ax ? b.x : b.x + b.w;
          y1 = ay + ((idx % 3) - 1) * 10;
          y2 = by + ((idx % 3) - 1) * 10;
          const midX = (x1 + x2) / 2;
          const d = 'M ' + x1 + ' ' + y1 + ' L ' + midX + ' ' + y1 + ' L ' + midX + ' ' + y2 + ' L ' + x2 + ' ' + y2;
          const marker = r.kind === 'assoc' ? 'url(#uml-assoc)' : 'url(#uml-inherit)';
          paths += '<g class="uml-rel-group is-' + r.kind + '" data-from="' + esc(r.from) + '" data-to="' + esc(r.to) + '">' +
            '<path class="uml-rel-line" d="' + d + '" marker-end="' + marker + '"><title>' + esc(r.from + ' ' + r.kind + ' ' + r.to) + '</title></path>' +
          '</g>';
        } else {
          y1 = by >= ay ? a.y + a.h : a.y;
          y2 = by >= ay ? b.y : b.y + b.h;
          x1 = ax + ((idx % 3) - 1) * 14;
          x2 = bx + ((idx % 3) - 1) * 14;
          const midY = (y1 + y2) / 2;
          const d = 'M ' + x1 + ' ' + y1 + ' L ' + x1 + ' ' + midY + ' L ' + x2 + ' ' + midY + ' L ' + x2 + ' ' + y2;
          const marker = r.kind === 'assoc' ? 'url(#uml-assoc)' : 'url(#uml-inherit)';
          paths += '<g class="uml-rel-group is-' + r.kind + '" data-from="' + esc(r.from) + '" data-to="' + esc(r.to) + '">' +
            '<path class="uml-rel-line" d="' + d + '" marker-end="' + marker + '"><title>' + esc(r.from + ' ' + r.kind + ' ' + r.to) + '</title></path>' +
          '</g>';
        }
      });

      svg.innerHTML = defs + paths;
    }

    function render(shouldFit) {
      if (!host) return;
      JA.syncEditorToState();
      lastModel = parseJavaWorkspaceModel();
      const types = lastModel.types;
      if (!types.length) {
        host.innerHTML = '<div class="uml-canvas is-empty"><div class="uml-empty-card"><strong>Aucune classe Java détectée</strong><p>Créez des classes, interfaces ou records dans vos fichiers <code>.java</code> pour visualiser le diagramme UML en direct.</p></div></div>';
        return;
      }
      const defaults = computeDefaultPositions(types);
      types.forEach(function (t) {
        if (!positions[t.fqcn]) positions[t.fqcn] = defaults[t.fqcn];
      });

      const cardsHtml = types.map(function (t) {
        const p = positions[t.fqcn] || { x: 24, y: 24 };
        const stereo = t.kind === 'class' ? '' : ('&laquo;' + esc(t.kind) + '&raquo;');
        const fieldsHtml = t.fields.slice(0, 10).map(function (f) {
          return '<button type="button" class="uml-row" data-uml-file="' + esc(t.filePath) + '" data-uml-line="' + f.line + '" title="Aller à ' + esc(t.filePath + ':' + f.line) + '">' +
            '<span class="uml-vis">' + esc(f.vis) + '</span>' +
            '<span class="uml-member' + (f.isStatic ? ' is-static' : '') + '">' + esc(f.name) + '</span>' +
            '<span class="uml-type">' + esc(f.type) + '</span>' +
          '</button>';
        }).join('');

        const methodsHtml = t.methods.slice(0, 10).map(function (m) {
          const sig = m.name + '(' + m.params + ')';
          return '<button type="button" class="uml-row" data-uml-file="' + esc(t.filePath) + '" data-uml-line="' + m.line + '" title="Aller à ' + esc(t.filePath + ':' + m.line) + '">' +
            '<span class="uml-vis">' + esc(m.vis) + '</span>' +
            '<span class="uml-member' + (m.isStatic ? ' is-static' : '') + (m.isAbstract ? ' is-abstract' : '') + '">' + esc(sig) + '</span>' +
            (m.ret ? '<span class="uml-type">' + esc(m.ret) + '</span>' : '') +
          '</button>';
        }).join('');

        return '<article class="uml-card is-kind-' + esc(t.kind) + '" data-uml-type="' + esc(t.fqcn) + '" style="left:' + Math.round(p.x) + 'px;top:' + Math.round(p.y) + 'px">' +
          '<header class="uml-card-head" data-uml-drag="' + esc(t.fqcn) + '">' +
            '<div class="uml-card-title-wrap">' +
              (stereo ? '<span class="uml-stereo">' + stereo + '</span>' : '') +
              '<button type="button" class="uml-card-name" data-uml-file="' + esc(t.filePath) + '" data-uml-line="' + t.line + '" title="Ouvrir ' + esc(t.filePath) + '">' + esc(t.name) + '</button>' +
            '</div>' +
            (t.pkg ? '<span class="uml-pkg">' + esc(t.pkg) + '</span>' : '') +
          '</header>' +
          (fieldsHtml ? '<div class="uml-section">' + fieldsHtml + '</div>' : '') +
          (methodsHtml ? '<div class="uml-section">' + methodsHtml + '</div>' : '') +
        '</article>';
      }).join('');

      host.innerHTML =
        '<div class="uml-canvas" id="uml-canvas">' +
          '<div class="uml-viewport" id="uml-viewport">' +
            '<div class="uml-stage" id="uml-stage">' +
              '<svg class="uml-svg" id="uml-svg" aria-hidden="true"></svg>' +
              cardsHtml +
            '</div>' +
          '</div>' +
          '<div class="uml-hud-bar">' +
            '<span class="uml-zoom-hud" id="uml-zoom-hud">100%</span>' +
            '<span class="uml-zoom-hud">' + esc(types.length + ' type' + (types.length > 1 ? 's' : '') + ' · ' + lastModel.relations.length + ' lien' + (lastModel.relations.length > 1 ? 's' : '')) + '</span>' +
          '</div>' +
        '</div>';

      requestAnimationFrame(function () {
        drawConnectors();
        if (shouldFit || !fitted) fitView();
        else applyTransform();
      });
    }

    function setExpanded(next) {
      expanded = Boolean(next);
      const lower = JA.$('#console-view');
      const btn = JA.$('#btn-uml-expand');
      if (lower) lower.classList.toggle('is-uml-expanded', expanded);
      if (btn) {
        btn.setAttribute('aria-pressed', String(expanded));
        btn.classList.toggle('active', expanded);
      }
      requestAnimationFrame(function () { drawConnectors(); fitView(); });
    }

    if (host) {
      let dragCard = null;
      let panDrag = null;
      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(function () {
          if (JA.state.consoleTab === 'uml' && JA.$('#uml-stage')) drawConnectors();
        });
        ro.observe(host);
      }

      host.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target.closest('button')) return;
        const head = e.target.closest('[data-uml-drag]');
        if (head) {
          const card = head.closest('.uml-card');
          if (!card) return;
          e.preventDefault();
          dragCard = {
            id: head.dataset.umlDrag,
            el: card,
            startX: e.clientX,
            startY: e.clientY,
            origX: parseFloat(card.style.left) || 0,
            origY: parseFloat(card.style.top) || 0
          };
          card.classList.add('is-dragging');
          return;
        }
        const canvas = e.target.closest('#uml-canvas');
        if (canvas && !e.target.closest('.uml-card')) {
          e.preventDefault();
          panDrag = { startX: e.clientX, startY: e.clientY, origX: view.x, origY: view.y, canvas: canvas };
          canvas.classList.add('is-panning');
        }
      });

      window.addEventListener('pointermove', function (e) {
        if (dragCard) {
          const nx = Math.round(dragCard.origX + (e.clientX - dragCard.startX) / view.zoom);
          const ny = Math.round(dragCard.origY + (e.clientY - dragCard.startY) / view.zoom);
          dragCard.el.style.left = nx + 'px';
          dragCard.el.style.top = ny + 'px';
          positions[dragCard.id] = { x: nx, y: ny };
          drawConnectors();
          return;
        }
        if (panDrag) {
          view.x = panDrag.origX + (e.clientX - panDrag.startX) * 0.9;
          view.y = panDrag.origY + (e.clientY - panDrag.startY) * 0.9;
          applyTransform();
        }
      });

      function endDrag() {
        if (dragCard) { dragCard.el.classList.remove('is-dragging'); dragCard = null; }
        if (panDrag) { if (panDrag.canvas) panDrag.canvas.classList.remove('is-panning'); panDrag = null; }
      }
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);

      host.addEventListener('wheel', function (e) {
        if (!e.target.closest('#uml-canvas')) return;
        e.preventDefault();
        const raw = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        zoomBy(Math.exp(-JA.clamp(raw, -80, 80) * 0.0011), e.clientX, e.clientY);
      }, { passive: false });

      host.addEventListener('click', function (e) {
        const target = e.target.closest('[data-uml-file]');
        if (target && JA.jumpToFileLocation) {
          if (expanded) setExpanded(false);
          JA.jumpToFileLocation(target.dataset.umlFile, Number(target.dataset.umlLine) || 1, 1);
        }
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && expanded) { e.preventDefault(); setExpanded(false); }
      });
    }

    const btnZoomOut = JA.$('#btn-uml-zoom-out');
    if (btnZoomOut) btnZoomOut.addEventListener('click', function () { zoomBy(1 / 1.15); });
    const btnZoomIn = JA.$('#btn-uml-zoom-in');
    if (btnZoomIn) btnZoomIn.addEventListener('click', function () { zoomBy(1.15); });
    const btnReset = JA.$('#btn-uml-reset');
    if (btnReset) btnReset.addEventListener('click', function () {
      Object.keys(positions).forEach(function (k) { delete positions[k]; });
      fitted = false;
      render(true);
    });
    const btnExpand = JA.$('#btn-uml-expand');
    if (btnExpand) btnExpand.addEventListener('click', function () { setExpanded(!expanded); });

    return {
      render: render,
      resetLayout: function () { Object.keys(positions).forEach(function (k) { delete positions[k]; }); fitted = false; },
      setExpanded: setExpanded,
      isExpanded: function () { return expanded; }
    };
  };
})(window.JA = window.JA || {});
