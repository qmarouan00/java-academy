/* ==========================================================================
   Recherche Opérationnelle : Moteur de Visualisations Mathématiques SVG
   Zéro dépendance · Adaptatif aux thèmes clair/sombre Learn Academy.
   Supporte :
     1. lp2d  : Résolution graphique 2D (polyèdre exact par demi-plans,
                sommets, points entiers PLNE, vecteur gradient & curseur
                interactif de droite iso-profit Z = c1*x1 + c2*x2).
     2. graph : Graphes orientés / non orientés pondérés (poids négatifs,
                chemins optimaux, arbres couvrants Kruskal, distances).
     3. bnb   : Arbre de Branch & Bound (séparation, évaluation, élagage).
   ========================================================================== */
(function (global) {
  'use strict';

  let uidCounter = 0;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtNum(v) {
    if (!Number.isFinite(v)) return '·';
    const r = Math.round(v * 100) / 100;
    return String(Object.is(r, -0) ? 0 : r);
  }

  /* ========================================================================
     1. LP2D : Résolution Graphique 2D & Curseur Iso-Profit Interactif
     ======================================================================== */
  // Sutherland-Hodgman half-plane clipping: keeps points with a*x + b*y <= rhs (or >=)
  function clipPolygon(poly, a, b, op, rhs) {
    if (!poly.length) return [];
    const sign = op === '>=' ? -1 : 1;
    const A = sign * a;
    const B = sign * b;
    const C = sign * rhs;
    const EPS = 1e-9;

    function evalPt(p) {
      return A * p[0] + B * p[1] - C;
    }

    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const curr = poly[i];
      const next = poly[(i + 1) % poly.length];
      const dCurr = evalPt(curr);
      const dNext = evalPt(next);
      const inCurr = dCurr <= EPS;
      const inNext = dNext <= EPS;

      if (inCurr && inNext) {
        out.push(next);
      } else if (inCurr && !inNext) {
        const t = dCurr / (dCurr - dNext);
        out.push([curr[0] + t * (next[0] - curr[0]), curr[1] + t * (next[1] - curr[1])]);
      } else if (!inCurr && inNext) {
        const t = dCurr / (dCurr - dNext);
        out.push([curr[0] + t * (next[0] - curr[0]), curr[1] + t * (next[1] - curr[1])]);
        out.push(next);
      }
    }
    return out;
  }

  // Clip line a*x + b*y = c to box [0, xMax] x [0, yMax]
  function clipLineToBox(a, b, c, xMax, yMax) {
    const pts = [];
    const EPS = 1e-9;
    function addUnique(x, y) {
      if (x < -EPS || x > xMax + EPS || y < -EPS || y > yMax + EPS) return;
      for (let i = 0; i < pts.length; i++) {
        if (Math.hypot(pts[i][0] - x, pts[i][1] - y) < 1e-5) return;
      }
      pts.push([Math.max(0, Math.min(xMax, x)), Math.max(0, Math.min(yMax, y))]);
    }
    if (Math.abs(b) > EPS) {
      addUnique(0, c / b);
      addUnique(xMax, (c - a * xMax) / b);
    }
    if (Math.abs(a) > EPS) {
      addUnique(c / a, 0);
      addUnique((c - b * yMax) / a, yMax);
    }
    if (pts.length < 2) return null;
    return [pts[0], pts[1]];
  }

  function renderLp2d(spec, fallbackTitle) {
    const uid = 'ro-lp-' + (++uidCounter);
    const title = spec.title || fallbackTitle || 'Résolution graphique 2D';
    const xMax = Number(spec.xMax) || 10;
    const yMax = Number(spec.yMax) || 10;
    const xLabel = spec.xLabel || 'x₁';
    const yLabel = spec.yLabel || 'x₂';
    const constraints = Array.isArray(spec.constraints) ? spec.constraints : [];
    const obj = spec.objective || null; // { c1, c2, sense: 'max'|'min', zOpt, zMin, zMax, label }
    const vertices = Array.isArray(spec.vertices) ? spec.vertices : [];
    const optimalSegment = Array.isArray(spec.optimalSegment) ? spec.optimalSegment : null;

    const W = 580;
    const H = 370;
    const padL = 52;
    const padR = 30;
    const padT = 26;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    function sx(x) { return padL + (x / xMax) * plotW; }
    function sy(y) { return padT + plotH - (y / yMax) * plotH; }

    // Compute exact feasible polygon inside [0, xMax] x [0, yMax]
    let poly = [[0, 0], [xMax, 0], [xMax, yMax], [0, yMax]];
    constraints.forEach(function (con) {
      if (con.op === '=') {
        poly = clipPolygon(poly, con.a, con.b, '<=', con.rhs + 0.04);
        poly = clipPolygon(poly, con.a, con.b, '>=', con.rhs - 0.04);
      } else {
        poly = clipPolygon(poly, con.a, con.b, con.op || '<=', con.rhs);
      }
    });

    const stepX = xMax <= 6 ? 1 : (xMax <= 14 ? 2 : Math.ceil(xMax / 7));
    const stepY = yMax <= 6 ? 1 : (yMax <= 14 ? 2 : Math.ceil(yMax / 7));

    const parts = [];
    parts.push('<svg class="ro-svg ro-svg-lp2d" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(title) + '">');
    parts.push('<defs>');
    parts.push('<clipPath id="' + uid + '-clip"><rect x="' + padL + '" y="' + padT + '" width="' + plotW + '" height="' + plotH + '"/></clipPath>');
    parts.push('<pattern id="' + uid + '-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="var(--accent)" stroke-opacity="0.22" stroke-width="1.5"/></pattern>');
    parts.push('<marker id="' + uid + '-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1 1.5 L8.5 5 L1 8.5 z" fill="var(--amber)"/></marker>');
    parts.push('</defs>');

    // Background grid
    parts.push('<rect x="' + padL + '" y="' + padT + '" width="' + plotW + '" height="' + plotH + '" fill="var(--surface)" rx="4"/>');
    for (let x = 0; x <= xMax + 1e-6; x += stepX) {
      const px = sx(x);
      parts.push('<line x1="' + px.toFixed(1) + '" y1="' + padT + '" x2="' + px.toFixed(1) + '" y2="' + (padT + plotH) + '" stroke="var(--border)" stroke-width="1" stroke-dasharray="2,3"/>');
      parts.push('<text x="' + px.toFixed(1) + '" y="' + (padT + plotH + 17) + '" text-anchor="middle" class="ro-svg-tick">' + fmtNum(x) + '</text>');
    }
    for (let y = 0; y <= yMax + 1e-6; y += stepY) {
      const py = sy(y);
      parts.push('<line x1="' + padL + '" y1="' + py.toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + py.toFixed(1) + '" stroke="var(--border)" stroke-width="1" stroke-dasharray="2,3"/>');
      parts.push('<text x="' + (padL - 9) + '" y="' + (py + 3.5).toFixed(1) + '" text-anchor="end" class="ro-svg-tick">' + fmtNum(y) + '</text>');
    }

    // Feasible region polygon
    parts.push('<g clip-path="url(#' + uid + '-clip)">');
    if (poly.length >= 3 && !spec.infeasible) {
      const ptsAttr = poly.map(function (p) { return sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1); }).join(' ');
      parts.push('<polygon points="' + ptsAttr + '" fill="var(--accent-soft)" stroke="none"/>');
      parts.push('<polygon points="' + ptsAttr + '" fill="url(#' + uid + '-hatch)" stroke="var(--accent)" stroke-width="1.6" stroke-linejoin="round"/>');
      if (spec.unbounded) {
        // Compute centroid of clipped polygon for unbounded label
        const cx = poly.reduce(function (s, p) { return s + p[0]; }, 0) / poly.length;
        const cy = poly.reduce(function (s, p) { return s + p[1]; }, 0) / poly.length;
        parts.push('<text x="' + sx(cx).toFixed(1) + '" y="' + sy(cy).toFixed(1) + '" text-anchor="middle" class="ro-svg-region-tag">Région non bornée ↗</text>');
      }
    } else if (spec.infeasible) {
      parts.push('<text x="' + (padL + plotW / 2).toFixed(1) + '" y="' + (padT + plotH / 2).toFixed(1) + '" text-anchor="middle" class="ro-svg-infeasible">Région réalisable vide (∅)</text>');
    }

    // Optional integer lattice points (for PLNE / Branch & Bound)
    if (spec.showLattice) {
      for (let gx = 0; gx <= Math.floor(xMax); gx++) {
        for (let gy = 0; gy <= Math.floor(yMax); gy++) {
          let ok = true;
          for (let ci = 0; ci < constraints.length; ci++) {
            const con = constraints[ci];
            const val = con.a * gx + con.b * gy;
            if (con.op === '>=' ? val < con.rhs - 1e-9 : val > con.rhs + 1e-9) { ok = false; break; }
          }
          if (ok) {
            parts.push('<circle cx="' + sx(gx).toFixed(1) + '" cy="' + sy(gy).toFixed(1) + '" r="3.4" fill="var(--accent)" opacity="0.85"/>');
          } else {
            parts.push('<circle cx="' + sx(gx).toFixed(1) + '" cy="' + sy(gy).toFixed(1) + '" r="1.6" fill="var(--text-muted)" opacity="0.28"/>');
          }
        }
      }
    }

    // Constraint lines
    const linePalette = ['#2563eb', '#0d9488', '#d97706', '#9333ea', '#e11d48'];
    constraints.forEach(function (con, idx) {
      const seg = clipLineToBox(con.a, con.b, con.rhs, xMax, yMax);
      if (!seg) return;
      const color = con.color || linePalette[idx % linePalette.length];
      const dash = con.dashed ? ' stroke-dasharray="6,4"' : '';
      parts.push('<line x1="' + sx(seg[0][0]).toFixed(1) + '" y1="' + sy(seg[0][1]).toFixed(1) + '" x2="' + sx(seg[1][0]).toFixed(1) + '" y2="' + sy(seg[1][1]).toFixed(1) + '" stroke="' + color + '" stroke-width="2"' + dash + ' opacity="0.88"/>');
      if (con.label) {
        const tPos = typeof con.labelT === 'number' ? con.labelT : (0.28 + (idx % 3) * 0.22);
        const lx = sx(seg[0][0] + tPos * (seg[1][0] - seg[0][0]));
        const ly = sy(seg[0][1] + tPos * (seg[1][1] - seg[0][1])) + (con.labelDy != null ? con.labelDy : -7);
        const ldx = con.labelDx || 0;
        const wEst = con.label.length * 6.4 + 10;
        parts.push('<rect x="' + (lx + ldx - wEst / 2).toFixed(1) + '" y="' + (ly - 11).toFixed(1) + '" width="' + wEst.toFixed(1) + '" height="15" rx="3" fill="var(--bg)" fill-opacity="0.88"/>');
        parts.push('<text x="' + (lx + ldx).toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" fill="' + color + '" class="ro-svg-con-label">' + esc(con.label) + '</text>');
      }
    });

    // Optional optimal segment (infinite solutions)
    if (optimalSegment && optimalSegment.length === 2) {
      parts.push('<line x1="' + sx(optimalSegment[0][0]).toFixed(1) + '" y1="' + sy(optimalSegment[0][1]).toFixed(1) + '" x2="' + sx(optimalSegment[1][0]).toFixed(1) + '" y2="' + sy(optimalSegment[1][1]).toFixed(1) + '" stroke="var(--green)" stroke-width="4.5" stroke-linecap="round"/>');
    }

    // Objective iso-profit line (interactive!)
    let sliderHtml = '';
    if (obj && (obj.c1 || obj.c2)) {
      const zOpt = Number.isFinite(Number(obj.zOpt)) ? Number(obj.zOpt) : 0;
      const zMin = Number.isFinite(Number(obj.zMin)) ? Number(obj.zMin) : Math.min(0, zOpt - 5);
      const zMax = Number.isFinite(Number(obj.zMax)) ? Number(obj.zMax) : Math.max(zOpt * 1.4, zOpt + 6, 10);
      const segObj = clipLineToBox(obj.c1, obj.c2, zOpt, xMax, yMax);
      if (segObj) {
        parts.push('<line class="ro-iso-line" data-iso-line x1="' + sx(segObj[0][0]).toFixed(1) + '" y1="' + sy(segObj[0][1]).toFixed(1) + '" x2="' + sx(segObj[1][0]).toFixed(1) + '" y2="' + sy(segObj[1][1]).toFixed(1) + '" stroke="var(--amber)" stroke-width="2.4" stroke-dasharray="7,4"/>');
      } else {
        parts.push('<line class="ro-iso-line" data-iso-line x1="0" y1="0" x2="0" y2="0" stroke="var(--amber)" stroke-width="2.4" stroke-dasharray="7,4" opacity="0"/>');
      }

      // Gradient direction arrow near origin or center
      const norm = Math.hypot(obj.c1, obj.c2) || 1;
      const dir = obj.sense === 'min' ? -1 : 1;
      const gx0 = xMax * 0.14;
      const gy0 = yMax * 0.14;
      const gx1 = gx0 + dir * (obj.c1 / norm) * (xMax * 0.14);
      const gy1 = gy0 + dir * (obj.c2 / norm) * (yMax * 0.14);
      if (gx1 >= 0 && gy1 >= 0 && gx1 <= xMax && gy1 <= yMax) {
        parts.push('<line x1="' + sx(gx0).toFixed(1) + '" y1="' + sy(gy0).toFixed(1) + '" x2="' + sx(gx1).toFixed(1) + '" y2="' + sy(gy1).toFixed(1) + '" stroke="var(--amber)" stroke-width="2" marker-end="url(#' + uid + '-arr)"/>');
      }

      const step = Math.max(0.1, Math.round(((zMax - zMin) / 80) * 10) / 10);
      sliderHtml =
        '<div class="ro-lp-controls" data-ro-lp-controls' +
          ' data-c1="' + Number(obj.c1) + '" data-c2="' + Number(obj.c2) + '"' +
          ' data-xmax="' + xMax + '" data-ymax="' + yMax + '"' +
          ' data-padl="' + padL + '" data-padt="' + padT + '" data-plotw="' + plotW + '" data-ploth="' + plotH + '"' +
          ' data-zopt="' + zOpt + '">' +
          '<span class="ro-lp-ctrl-label">Droite ' + esc(obj.label || 'Z') + ' = <strong data-ro-z-val>' + fmtNum(zOpt) + '</strong></span>' +
          '<input type="range" class="ro-lp-slider" min="' + zMin + '" max="' + zMax + '" step="' + step + '" value="' + zOpt + '" aria-label="Déplacer la droite de la fonction objectif">' +
          '<button type="button" class="ro-lp-reset-btn" data-ro-z-reset>Optimum (' + fmtNum(zOpt) + ')</button>' +
        '</div>';
    }
    parts.push('</g>');

    // Axes
    parts.push('<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (padL + plotW + 8) + '" y2="' + (padT + plotH) + '" stroke="var(--text-secondary)" stroke-width="1.6"/>');
    parts.push('<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + padL + '" y2="' + (padT - 8) + '" stroke="var(--text-secondary)" stroke-width="1.6"/>');
    parts.push('<text x="' + (padL + plotW + 12) + '" y="' + (padT + plotH + 4) + '" class="ro-svg-axis">' + esc(xLabel) + '</text>');
    parts.push('<text x="' + (padL - 4) + '" y="' + (padT - 11) + '" text-anchor="middle" class="ro-svg-axis">' + esc(yLabel) + '</text>');

    // Vertices & highlighted optimal points
    vertices.forEach(function (v) {
      const vx = sx(v.x);
      const vy = sy(v.y);
      const isOpt = Boolean(v.optimal);
      const isBad = Boolean(v.infeasible);
      const fill = isOpt ? 'var(--green)' : (isBad ? 'var(--red)' : 'var(--accent)');
      if (isOpt) {
        parts.push('<circle cx="' + vx.toFixed(1) + '" cy="' + vy.toFixed(1) + '" r="9" fill="var(--green)" fill-opacity="0.2" stroke="var(--green)" stroke-width="1.5"/>');
      }
      parts.push('<circle cx="' + vx.toFixed(1) + '" cy="' + vy.toFixed(1) + '" r="' + (isOpt ? '5' : '4') + '" fill="' + fill + '" stroke="var(--bg)" stroke-width="1.6"/>');
      if (v.label) {
        const dx = v.dx != null ? v.dx : 10;
        const dy = v.dy != null ? v.dy : -10;
        const anchor = dx < 0 ? 'end' : 'start';
        const tx = vx + dx;
        const ty = vy + dy;
        parts.push('<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" text-anchor="' + anchor + '" class="ro-svg-vertex' + (isOpt ? ' is-opt' : '') + '">' + esc(v.label) + '</text>');
      }
    });

    parts.push('</svg>');

    return wrapVisualCard(title, parts.join(''), sliderHtml, spec.note || '');
  }

  /* ========================================================================
     2. GRAPH : Graphes Orientés / Non Orientés Pondérés (Dijkstra, BF, Kruskal)
     ======================================================================== */
  function renderGraph(spec, fallbackTitle) {
    const uid = 'ro-gr-' + (++uidCounter);
    const title = spec.title || fallbackTitle || 'Graphe';
    const directed = Boolean(spec.directed);
    const nodes = Array.isArray(spec.nodes) ? spec.nodes : [];
    const edges = Array.isArray(spec.edges) ? spec.edges : [];
    const W = Number(spec.width) || 600;
    const H = Number(spec.height) || 290;
    const R = Number(spec.radius) || 19;

    const nodeMap = {};
    nodes.forEach(function (n) { nodeMap[n.id] = n; });

    const parts = [];
    parts.push('<svg class="ro-svg ro-svg-graph" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(title) + '">');
    parts.push('<defs>');
    parts.push('<marker id="' + uid + '-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M1 1.5 L9 5 L1 8.5 z" fill="var(--text-muted)"/></marker>');
    parts.push('<marker id="' + uid + '-arr-hl" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1.5 L9 5 L1 8.5 z" fill="var(--green)"/></marker>');
    parts.push('<marker id="' + uid + '-arr-neg" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1.5 L9 5 L1 8.5 z" fill="var(--red)"/></marker>');
    parts.push('</defs>');

    // Optional cut line (for MST cut property)
    if (spec.cutPath) {
      parts.push('<path d="' + esc(spec.cutPath) + '" fill="none" stroke="var(--amber)" stroke-width="2" stroke-dasharray="6,5"/>');
      if (spec.cutLabel) {
        parts.push('<text x="' + (spec.cutLabelX || W / 2) + '" y="' + (spec.cutLabelY || 22) + '" text-anchor="middle" fill="var(--amber)" class="ro-svg-con-label">' + esc(spec.cutLabel) + '</text>');
      }
    }

    // Edges
    edges.forEach(function (e) {
      const a = nodeMap[e.from];
      const b = nodeMap[e.to];
      if (!a || !b) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const x1 = a.x + ux * (R + 2);
      const y1 = a.y + uy * (R + 2);
      const x2 = b.x - ux * (R + (directed ? 5 : 2));
      const y2 = b.y - uy * (R + (directed ? 5 : 2));

      const isHl = e.state === 'highlight' || e.state === 'tree' || e.state === 'path';
      const isRej = e.state === 'rejected';
      const isNeg = typeof e.weight === 'number' ? e.weight < 0 : /^-\d/.test(String(e.weight || ''));
      const stroke = isHl ? 'var(--green)' : (isNeg ? 'var(--red)' : (isRej ? 'var(--text-muted)' : 'var(--border-strong, var(--text-muted))'));
      const sw = isHl ? 3.2 : (isRej ? 1.4 : 2);
      const dash = isRej ? ' stroke-dasharray="5,4" opacity="0.45"' : (e.dashed ? ' stroke-dasharray="5,4"' : '');
      const marker = directed ? (' marker-end="url(#' + uid + (isHl ? '-arr-hl' : (isNeg ? '-arr-neg' : '-arr')) + ')"') : '';

      const curve = Number(e.curve) || 0;
      const mx = (x1 + x2) / 2 - uy * curve;
      const my = (y1 + y2) / 2 + ux * curve;

      if (curve) {
        parts.push('<path d="M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Q ' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '"' + dash + marker + '/>');
      } else {
        parts.push('<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + stroke + '" stroke-width="' + sw + '"' + dash + marker + '/>');
      }

      if (e.weight != null && String(e.weight) !== '') {
        const wText = String(e.weight);
        const lx = curve ? ((x1 + 2 * mx + x2) / 4) : ((x1 + x2) / 2 + (e.dx || 0));
        const ly = curve ? ((y1 + 2 * my + y2) / 4) : ((y1 + y2) / 2 + (e.dy || 0));
        const pw = Math.max(20, wText.length * 7.5 + 10);
        const pillFill = isHl ? 'var(--green-soft)' : (isNeg ? 'var(--red-soft, rgba(220,38,38,0.12))' : 'var(--bg)');
        const pillStroke = isHl ? 'var(--green)' : (isNeg ? 'var(--red)' : 'var(--border)');
        const txtFill = isHl ? 'var(--green)' : (isNeg ? 'var(--red)' : 'var(--text)');
        parts.push('<rect x="' + (lx - pw / 2).toFixed(1) + '" y="' + (ly - 9.5).toFixed(1) + '" width="' + pw.toFixed(1) + '" height="19" rx="9.5" fill="' + pillFill + '" stroke="' + pillStroke + '" stroke-width="1.2"/>');
        parts.push('<text x="' + lx.toFixed(1) + '" y="' + (ly + 4).toFixed(1) + '" text-anchor="middle" fill="' + txtFill + '" class="ro-svg-weight">' + esc(wText) + '</text>');
      }
    });

    // Nodes
    nodes.forEach(function (n) {
      const tone = n.tone || 'default';
      let fill = 'var(--surface)';
      let stroke = 'var(--text-secondary)';
      let txt = 'var(--text)';
      if (tone === 'source' || tone === 'accent') {
        fill = 'var(--accent-soft)'; stroke = 'var(--accent)'; txt = 'var(--accent)';
      } else if (tone === 'green' || tone === 'done' || tone === 'target') {
        fill = 'var(--green-soft)'; stroke = 'var(--green)'; txt = 'var(--green)';
      } else if (tone === 'amber') {
        fill = 'var(--amber-soft)'; stroke = 'var(--amber)'; txt = 'var(--amber)';
      } else if (tone === 'red') {
        fill = 'rgba(220,38,38,0.12)'; stroke = 'var(--red)'; txt = 'var(--red)';
      }
      parts.push('<circle cx="' + n.x + '" cy="' + n.y + '" r="' + R + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.2"/>');
      parts.push('<text x="' + n.x + '" y="' + (n.y + 4.5) + '" text-anchor="middle" fill="' + txt + '" class="ro-svg-node-label">' + esc(n.label || n.id) + '</text>');
      if (n.badge) {
        const by = n.badgePos === 'bottom' ? (n.y + R + 13) : (n.y - R - 7);
        parts.push('<text x="' + n.x + '" y="' + by + '" text-anchor="middle" class="ro-svg-node-badge">' + esc(n.badge) + '</text>');
      }
    });

    parts.push('</svg>');
    return wrapVisualCard(title, parts.join(''), '', spec.note || '');
  }

  /* ========================================================================
     3. BNB : Arbre de Branch & Bound (Séparation, Évaluation & Élagage)
     ======================================================================== */
  function renderBnb(spec, fallbackTitle) {
    const title = spec.title || fallbackTitle || 'Arbre de Branch & Bound';
    const nodes = Array.isArray(spec.nodes) ? spec.nodes : [];
    const edges = Array.isArray(spec.edges) ? spec.edges : [];
    const W = Number(spec.width) || 640;
    const H = Number(spec.height) || 390;
    const boxW = Number(spec.boxW) || 148;
    const boxH = Number(spec.boxH) || 64;

    const map = {};
    nodes.forEach(function (n) { map[n.id] = n; });

    const parts = [];
    parts.push('<svg class="ro-svg ro-svg-bnb" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(title) + '">');

    // Edges with branching condition pills
    edges.forEach(function (e) {
      const a = map[e.from];
      const b = map[e.to];
      if (!a || !b) return;
      const x1 = a.x;
      const y1 = a.y + boxH / 2;
      const x2 = b.x;
      const y2 = b.y - boxH / 2;
      parts.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--border-strong, var(--text-muted))" stroke-width="1.8"/>');
      if (e.label) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const pw = Math.max(46, e.label.length * 6.8 + 14);
        parts.push('<rect x="' + (mx - pw / 2).toFixed(1) + '" y="' + (my - 10).toFixed(1) + '" width="' + pw.toFixed(1) + '" height="20" rx="10" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.2"/>');
        parts.push('<text x="' + mx.toFixed(1) + '" y="' + (my + 4).toFixed(1) + '" text-anchor="middle" fill="var(--accent)" class="ro-svg-bnb-edge">' + esc(e.label) + '</text>');
      }
    });

    // Node cards
    nodes.forEach(function (n) {
      const x = n.x - boxW / 2;
      const y = n.y - boxH / 2;
      const st = n.status || 'branch';
      let stroke = 'var(--border)';
      let fill = 'var(--surface)';
      let headColor = 'var(--accent)';
      if (st === 'optimal') { stroke = 'var(--green)'; fill = 'var(--green-soft)'; headColor = 'var(--green)'; }
      else if (st === 'pruned') { stroke = 'var(--amber)'; fill = 'var(--amber-soft)'; headColor = 'var(--amber)'; }
      else if (st === 'infeasible') { stroke = 'var(--red)'; fill = 'rgba(220,38,38,0.08)'; headColor = 'var(--red)'; }

      parts.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + boxW + '" height="' + boxH + '" rx="8" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (st === 'optimal' ? '2.4' : '1.6') + '"/>');
      parts.push('<text x="' + n.x + '" y="' + (y + 18).toFixed(1) + '" text-anchor="middle" fill="' + headColor + '" class="ro-svg-bnb-id">' + esc(n.title || n.id) + '</text>');
      if (n.sol) {
        parts.push('<text x="' + n.x + '" y="' + (y + 36).toFixed(1) + '" text-anchor="middle" class="ro-svg-bnb-sol">' + esc(n.sol) + '</text>');
      }
      if (n.z) {
        parts.push('<text x="' + n.x + '" y="' + (y + 53).toFixed(1) + '" text-anchor="middle" class="ro-svg-bnb-z">' + esc(n.z) + '</text>');
      }
    });

    parts.push('</svg>');
    return wrapVisualCard(title, parts.join(''), '', spec.note || '');
  }

  function wrapVisualCard(title, svgHtml, controlsHtml, note) {
    let html = '<div class="diagram-block ro-visual-block">';
    html += '<div class="diagram-head">';
    html += '<span class="diagram-title">' + esc(title) + '</span>';
    html += '<button class="diagram-zoom-btn" type="button" data-diagram-zoom title="Agrandir la visualisation" aria-label="Agrandir la visualisation">';
    html += '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
    html += '</button></div>';
    html += '<div class="diagram-canvas ro-visual-canvas">' + svgHtml + '</div>';
    if (controlsHtml) html += controlsHtml;
    if (note) html += '<div class="ro-visual-note">' + esc(note) + '</div>';
    html += '</div>';
    return html;
  }

  function render(spec, fallbackTitle) {
    if (!spec || typeof spec !== 'object') return '';
    const t = String(spec.type || '').toLowerCase();
    if (t === 'lp2d') return renderLp2d(spec, fallbackTitle);
    if (t === 'graph') return renderGraph(spec, fallbackTitle);
    if (t === 'bnb') return renderBnb(spec, fallbackTitle);
    return '';
  }

  /* Interactive binding for LP2D iso-profit sliders */
  function bindInteractive(root) {
    const container = root || document;
    const ctrls = container.querySelectorAll('[data-ro-lp-controls]');
    ctrls.forEach(function (ctrl) {
      if (ctrl.dataset.bound === '1') return;
      ctrl.dataset.bound = '1';
      const slider = ctrl.querySelector('.ro-lp-slider');
      const valEl = ctrl.querySelector('[data-ro-z-val]');
      const resetBtn = ctrl.querySelector('[data-ro-z-reset]');
      const block = ctrl.closest('.ro-visual-block');
      const isoLine = block ? block.querySelector('[data-iso-line]') : null;
      if (!slider || !isoLine) return;

      const c1 = Number(ctrl.dataset.c1);
      const c2 = Number(ctrl.dataset.c2);
      const xMax = Number(ctrl.dataset.xmax);
      const yMax = Number(ctrl.dataset.ymax);
      const padL = Number(ctrl.dataset.padl);
      const padT = Number(ctrl.dataset.padt);
      const plotW = Number(ctrl.dataset.plotw);
      const plotH = Number(ctrl.dataset.ploth);
      const zOpt = Number(ctrl.dataset.zopt);

      function update(zVal) {
        const z = Number(zVal);
        if (valEl) valEl.textContent = fmtNum(z);
        const seg = clipLineToBox(c1, c2, z, xMax, yMax);
        if (!seg) {
          isoLine.setAttribute('opacity', '0');
          return;
        }
        const x1 = padL + (seg[0][0] / xMax) * plotW;
        const y1 = padT + plotH - (seg[0][1] / yMax) * plotH;
        const x2 = padL + (seg[1][0] / xMax) * plotW;
        const y2 = padT + plotH - (seg[1][1] / yMax) * plotH;
        isoLine.setAttribute('x1', x1.toFixed(1));
        isoLine.setAttribute('y1', y1.toFixed(1));
        isoLine.setAttribute('x2', x2.toFixed(1));
        isoLine.setAttribute('y2', y2.toFixed(1));
        isoLine.setAttribute('opacity', '1');
      }

      slider.addEventListener('input', function () { update(slider.value); });
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          slider.value = String(zOpt);
          update(zOpt);
        });
      }
    });
  }

  const api = { render: render, bindInteractive: bindInteractive, clipPolygon: clipPolygon, clipLineToBox: clipLineToBox };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.ROVisuals = api;
})(typeof window !== 'undefined' ? window : globalThis);
