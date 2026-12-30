/* ==========================================================================
   COO en UML — Générateur déterministe de squelette Java (UMD)
   Traduit un diagramme de classes UML (type: class) en classes/interfaces Java
   propres (visibilité, abstract, static, extends, implements, relations 1/N).
   Pont concret avec le cours Java Avancé (Ch. 2 POO / Héritage / Interfaces).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../../core/diagram.js'));
  } else {
    root.UmlJavaExport = factory(root.JavaAcademyDiagram);
  }
})(typeof window !== 'undefined' ? window : globalThis, function (Diagram) {
  'use strict';

  function sanitizeIdent(raw, fallback) {
    const clean = String(raw || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9_$]/g, '');
    if (!clean) return fallback || 'Element';
    return /^[0-9]/.test(clean) ? ('_' + clean) : clean;
  }

  function mapVisibility(sym) {
    if (sym === '+') return 'public ';
    if (sym === '-') return 'private ';
    if (sym === '#') return 'protected ';
    return '';
  }

  function mapType(rawType) {
    const t = String(rawType || '').trim();
    if (!t) return 'Object';
    const low = t.toLowerCase();
    if (low === 'int' || low === 'integer') return 'int';
    if (low === 'float') return 'float';
    if (low === 'double') return 'double';
    if (low === 'boolean' || low === 'bool') return 'boolean';
    if (low === 'char') return 'char';
    if (low === 'void') return 'void';
    if (low === 'string' || low === 'chaine') return 'String';
    if (low === 'date') return 'LocalDate';
    return sanitizeIdent(t, 'Object');
  }

  function parseMemberField(line) {
    const isStatic = /\{static\}/i.test(line);
    const clean = line.replace(/\s*\{static\}\s*/gi, '').trim();
    const m = clean.match(/^([+\-#~])?\s*(\/?[A-Za-zÀ-ÿ_][\wÀ-ÿ]*)(?:\s*:\s*([^=]+?))?(?:\s*=\s*(.+))?$/);
    if (!m) return '    // ' + clean;
    const vis = mapVisibility(m[1] || '-');
    const derived = m[2].charAt(0) === '/';
    const name = sanitizeIdent(derived ? m[2].slice(1) : m[2], 'champ');
    const type = mapType(m[3] || 'Object');
    const init = m[4] ? (' = ' + m[4].trim().replace(/^FALSE$/i, 'false').replace(/^TRUE$/i, 'true')) : '';
    const comment = derived ? ' // attribut dérivé' : '';
    return '    ' + vis + (isStatic ? 'static ' : '') + type + ' ' + name + init + ';' + comment;
  }

  function parseMemberMethod(line, isInterface) {
    const isStatic = /\{static\}/i.test(line);
    const isAbs = /\{abstract\}/i.test(line);
    const clean = line.replace(/\s*\{(?:static|abstract)\}\s*/gi, '').trim();
    const m = clean.match(/^([+\-#~])?\s*([A-Za-zÀ-ÿ_][\wÀ-ÿ]*)\s*\(([^)]*)\)(?:\s*:\s*(.+))?$/);
    if (!m) return '    // ' + clean;
    const vis = isInterface ? '' : mapVisibility(m[1] || '+');
    const name = sanitizeIdent(m[2], 'operation');
    const params = (m[3] || '').split(',').map(function (p) {
      const pt = p.trim();
      if (!pt) return '';
      const pm = pt.match(/^([A-Za-zÀ-ÿ_][\wÀ-ÿ]*)\s*:\s*(.+)$/);
      if (pm) return mapType(pm[2]) + ' ' + sanitizeIdent(pm[1], 'arg');
      return 'Object ' + sanitizeIdent(pt, 'arg');
    }).filter(Boolean).join(', ');
    const ret = mapType(m[4] || 'void');
    if (isInterface) {
      return '    ' + ret + ' ' + name + '(' + params + ');';
    }
    if (isAbs) {
      return '    ' + vis + 'abstract ' + ret + ' ' + name + '(' + params + ');';
    }
    const body = ret === 'void' ? '{}'
      : (ret === 'boolean' ? '{ return false; }'
        : (ret === 'int' || ret === 'float' || ret === 'double' ? '{ return 0; }' : '{ return null; }'));
    return '    ' + vis + (isStatic ? 'static ' : '') + ret + ' ' + name + '(' + params + ') ' + body;
  }

  function isMultiCard(card) {
    return /\*|\.\.[2-9]|\.\.\d{2}|^[2-9]/.test(String(card || ''));
  }

  function generate(source) {
    const spec = Diagram && Diagram.parse ? Diagram.parse(source) : null;
    if (!spec || spec.type !== 'class') {
      return {
        supported: false,
        reason: 'La génération de squelette Java s’applique aux diagrammes de classes (`type: class`).',
        code: ''
      };
    }

    const classes = (spec.classes || []).filter(function (c) { return !c.isNote && !c.instance; });
    if (!classes.length) {
      return {
        supported: false,
        reason: 'Aucune classe concrète ou interface à traduire (les diagrammes d’objets représentent des instances).',
        code: ''
      };
    }

    const rels = spec.relations || [];
    const byId = Object.create(null);
    classes.forEach(function (c) { byId[c.id] = c; });

    let needsList = false;
    let needsDate = false;
    const blocks = [];

    classes.forEach(function (c) {
      const clsName = sanitizeIdent(c.name || c.id, 'Classe');
      const isInterface = String(c.stereotype || '').toLowerCase() === 'interface';
      const isAbstract = !isInterface && (c.abstract || String(c.stereotype || '').toLowerCase() === 'abstract');

      const parents = rels.filter(function (r) { return r.kind === 'extends' && r.from === c.id && byId[r.to]; })
        .map(function (r) { return sanitizeIdent(byId[r.to].name || byId[r.to].id); });
      const ifaces = rels.filter(function (r) { return r.kind === 'implements' && r.from === c.id && byId[r.to]; })
        .map(function (r) { return sanitizeIdent(byId[r.to].name || byId[r.to].id); });

      let header = 'public ' + (isInterface ? 'interface ' : (isAbstract ? 'abstract class ' : 'class ')) + clsName;
      if (parents.length) header += ' extends ' + parents[0];
      if (!isInterface && ifaces.length) header += ' implements ' + ifaces.join(', ');
      header += ' {';

      const lines = [header];
      (c.fields || []).forEach(function (f) {
        const line = parseMemberField(f);
        if (line.indexOf('LocalDate') !== -1) needsDate = true;
        lines.push(line);
      });

      // Champs dérivés des relations sortantes (composition / agrégation / navigabilité)
      if (!isInterface) {
        rels.forEach(function (r) {
          if (r.from !== c.id || !byId[r.to]) return;
          if (r.kind !== 'composition' && r.kind !== 'aggregation' && r.kind !== 'navigable' && r.kind !== 'association') return;
          const targetName = sanitizeIdent(byId[r.to].name || byId[r.to].id);
          const fieldBase = targetName.charAt(0).toLowerCase() + targetName.slice(1);
          const multi = isMultiCard(r.toCard || r.multiplicity);
          if (multi) {
            needsList = true;
            lines.push('    private List<' + targetName + '> ' + fieldBase + 's = new ArrayList<>(); // ' + r.kind + (r.toCard ? (' ' + r.toCard) : ''));
          } else {
            lines.push('    private ' + targetName + ' ' + fieldBase + '; // ' + r.kind + (r.toCard ? (' ' + r.toCard) : ''));
          }
        });
      }

      if ((c.methods || []).length) {
        if (lines.length > 1) lines.push('');
        c.methods.forEach(function (m) {
          const line = parseMemberMethod(m, isInterface);
          if (line.indexOf('LocalDate') !== -1) needsDate = true;
          lines.push(line);
        });
      }

      lines.push('}');
      blocks.push(lines.join('\n'));
    });

    const imports = [];
    if (needsDate) imports.push('import java.time.LocalDate;');
    if (needsList) {
      imports.push('import java.util.ArrayList;');
      imports.push('import java.util.List;');
    }

    const code = [
      '// Squelette Java généré depuis le diagramme de classes UML',
      imports.length ? imports.join('\n') + '\n' : '',
      blocks.join('\n\n')
    ].filter(Boolean).join('\n');

    return {
      supported: true,
      classCount: classes.length,
      code: code
    };
  }

  return { generate: generate };
});
