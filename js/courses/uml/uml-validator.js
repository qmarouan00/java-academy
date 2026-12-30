/* ==========================================================================
   COO en UML — Validateur structurel et sémantique déterministe (UMD)
   Rôle distinct du Tuteur IA : vérifie objectivement la syntaxe, les types,
   les relations (sens «include»/«extend», composition/agrégation/héritage),
   les cardinalités et les règles de bonne formation UML.
   Le rapport structuré est transmis au Tuteur IA pour éviter toute contradiction.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../../core/diagram.js'));
  } else {
    root.UmlValidator = factory(root.JavaAcademyDiagram);
  }
})(typeof window !== 'undefined' ? window : globalThis, function (Diagram) {
  'use strict';

  function norm(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function matches(text, pattern) {
    if (!pattern) return true;
    try {
      return new RegExp(pattern, 'i').test(norm(text));
    } catch (_e) {
      return norm(text).indexOf(norm(pattern)) !== -1;
    }
  }

  function matchesAny(texts, pattern) {
    if (!pattern) return true;
    return texts.some(function (t) { return matches(t, pattern); });
  }

  function ucLabels(spec, id) {
    const a = (spec.actors || []).find(function (x) { return x.id === id; });
    if (a) return [a.id, a.label];
    const u = (spec.usecases || []).find(function (x) { return x.id === id; });
    if (u) return [u.id, u.label];
    return [id];
  }

  function classLabels(spec, id) {
    const c = (spec.classes || []).find(function (x) { return x.id === id; });
    return c ? [c.id, c.name] : [id];
  }

  function stateLabels(spec, id) {
    const s = (spec.states || []).find(function (x) { return x.id === id; });
    return s ? [s.id, s.label] : [id];
  }

  /* ---------------------- 1. Règles génériques UML ----------------------- */
  function runGenericChecks(spec) {
    const items = [];
    if (!spec) {
      return [{ ok: false, level: 'error', label: 'Syntaxe UML non reconnue', detail: 'Commencez par `type: usecase`, `type: package`, `type: class`, `type: object`, `type: sequence`, `type: state` ou `type: activity`.' }];
    }
    const v = Diagram && Diagram.validateSpec ? Diagram.validateSpec(spec) : { valid: true };
    if (!v.valid) {
      items.push({ ok: false, level: 'error', label: 'Spécification incomplète', detail: v.reason || 'Éléments manquants.' });
      return items;
    }

    if (spec.type === 'usecase') {
      const actors = spec.actors || [];
      const ucs = spec.usecases || [];
      const rels = spec.relations || [];
      items.push({
        ok: actors.length > 0,
        level: actors.length > 0 ? 'ok' : 'warn',
        label: actors.length > 0 ? (actors.length + ' acteur(s) identifié(s)') : 'Aucun acteur déclaré',
        detail: actors.length > 0 ? '' : 'Un diagramme de CU relie toujours au moins un acteur externe au système.'
      });
      // Vérifier qu'aucun CU n'est totalement isolé
      const connected = new Set();
      rels.forEach(function (r) { connected.add(r.from); connected.add(r.to); });
      const orphans = ucs.filter(function (u) { return !connected.has(u.id); });
      if (orphans.length) {
        items.push({
          ok: false,
          level: 'warn',
          label: orphans.length + ' cas d’utilisation isolé(s)',
          detail: 'Reliez : ' + orphans.map(function (u) { return u.label; }).join(', ') + '.'
        });
      }
      // Vérifier qu'un acteur ne pointe pas vers un CU avec include/extend
      const actorIds = new Set(actors.map(function (a) { return a.id; }));
      const badActorRel = rels.filter(function (r) {
        return (r.kind === 'include' || r.kind === 'extend') && (actorIds.has(r.from) || actorIds.has(r.to));
      });
      if (badActorRel.length) {
        items.push({
          ok: false,
          level: 'error',
          label: '«include» / «extend» interdit sur un acteur',
          detail: 'Ces relations relient uniquement deux cas d’utilisation. Entre deux acteurs, seule la généralisation (--|>) existe.'
        });
      }
    } else if (spec.type === 'class') {
      const rels = spec.relations || [];
      const classes = spec.classes || [];
      const isObjDiagram = classes.length > 0 && classes.every(function (c) { return c.instance || c.isNote; });
      if (isObjDiagram) {
        const withMethods = classes.filter(function (c) { return c.instance && c.methods && c.methods.length > 0; });
        if (withMethods.length) {
          items.push({
            ok: false,
            level: 'warn',
            label: 'Méthodes affichées dans un diagramme d’objets',
            detail: 'En UML (Ch. 3), le compartiment des méthodes n’est pas indiqué sur les objets.'
          });
        }
        const withCards = rels.filter(function (r) { return r.fromCard || r.toCard || r.multiplicity; });
        if (withCards.length) {
          items.push({
            ok: false,
            level: 'warn',
            label: 'Cardinalités sur un diagramme d’objets',
            detail: 'Les multiplicités appartiennent au diagramme de classes, jamais aux liens d’objets.'
          });
        }
      } else {
        // Règle UML Composition : côté composite (fromCard) doit être 1 ou 0..1 (si renseigné)
        rels.forEach(function (r) {
          if (r.kind === 'composition' && r.fromCard && !/^(?:1|0\.\.1|1\.\.1)$/.test(r.fromCard.trim())) {
            items.push({
              ok: false,
              level: 'error',
              label: 'Multiplicité invalide côté composite (' + r.from + ' "' + r.fromCard + '" *-- ' + r.to + ')',
              detail: 'En composition UML, un composant appartient à au plus un composite : la cardinalité côté losange plein doit être 1 ou 0..1.'
            });
          }
        });
      }
    } else if (spec.type === 'sequence') {
      const msgs = spec.messages || [];
      if (!msgs.length) {
        items.push({ ok: false, level: 'warn', label: 'Aucun message échangé', detail: 'Ajoutez au moins une interaction (`A -> B : message()`).' });
      }
    } else if (spec.type === 'state') {
      const states = spec.states || [];
      const trans = spec.transitions || [];
      const hasInit = states.some(function (s) { return s.initial; }) || states.some(function (s) { return s.kind === 'decision'; });
      if (!hasInit) {
        items.push({
          ok: false,
          level: 'warn',
          label: 'État initial manquant',
          detail: 'Ajoutez `initial: true` sur l’état de départ (obligatoire en UML Ch. 5).'
        });
      }
      // Vérifier décisions : >= 2 sorties et clause [else] recommandée
      states.filter(function (s) { return s.kind === 'decision'; }).forEach(function (dec) {
        const outs = trans.filter(function (t) { return t.from === dec.id; });
        if (outs.length < 2) {
          items.push({ ok: false, level: 'warn', label: 'Point de décision « ' + dec.id + ' » à moins de 2 sorties', detail: 'Un point de décision doit aiguiller vers au moins 2 branches.' });
        }
      });
    } else if (spec.type === 'activity') {
      const nodes = spec.nodes || [];
      const edges = spec.edges || [];
      const hasStart = nodes.some(function (n) { return n.kind === 'start'; });
      const hasEnd = nodes.some(function (n) { return n.kind === 'end' || n.kind === 'flowend'; });
      if (!hasStart) items.push({ ok: false, level: 'warn', label: 'Nœud initial (`start`) manquant', detail: 'Ajoutez `start` pour marquer le début du flot.' });
      if (!hasEnd) items.push({ ok: false, level: 'warn', label: 'Nœud final (`end`) manquant', detail: 'Ajoutez `end` (fin d’activité) ou `flowend` (fin de flot).' });
      const forks = nodes.filter(function (n) { return n.kind === 'fork'; }).length;
      const joins = nodes.filter(function (n) { return n.kind === 'join'; }).length;
      if (forks > 0 && joins === 0) {
        items.push({ ok: false, level: 'warn', label: 'Bifurcation (`fork`) sans union (`join`)', detail: 'En UML (Ch. 6), un `fork` s’apparie généralement avec un `join` pour synchroniser les flots parallèles.' });
      }
      nodes.filter(function (n) { return n.kind === 'decision'; }).forEach(function (dec) {
        const outs = edges.filter(function (e) { return e.from === dec.id; });
        const hasElse = outs.some(function (e) { return /\[(?:else|sinon|non)\]/i.test(e.label || ''); });
        if (outs.length >= 2 && !hasElse) {
          items.push({ ok: false, level: 'warn', label: 'Décision « ' + (dec.label || dec.id) + ' » sans garde `[else]`', detail: 'Le cours Ch. 6 recommande une branche `[else]` pour garantir qu’au moins une garde est toujours vraie.' });
        }
      });
    } else if (spec.type === 'package') {
      if (!(spec.packages || []).length) {
        items.push({ ok: false, level: 'error', label: 'Aucun package défini', detail: 'Déclarez des packages avec `pkg id "Nom"`.' });
      }
    }

    if (!items.length) {
      items.push({ ok: true, level: 'ok', label: 'Structure UML valide (' + spec.type + ')', detail: 'Aucune anomalie structurelle détectée.' });
    }
    return items;
  }

  /* ------------------ 2. Règles objectives par exercice ------------------ */
  function evalExerciseCheck(spec, chk) {
    if (!spec) return { ok: false, level: 'error', label: chk.label, detail: 'Modèle non parsable.' };

    if (chk.kind === 'type') {
      const ok = spec.type === chk.value;
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : ('Type détecté : `' + spec.type + '` au lieu de `' + chk.value + '`.') };
    }

    if (chk.kind === 'actor') {
      const ok = (spec.actors || []).some(function (a) { return matchesAny([a.id, a.label], chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Déclarez cet acteur avec `actor Nom`.' };
    }

    if (chk.kind === 'usecase') {
      const ok = (spec.usecases || []).some(function (u) { return matchesAny([u.id, u.label], chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Déclarez ce cas d’utilisation avec `uc id "Libellé"`.' };
    }

    if (chk.kind === 'ucRelation') {
      const rels = spec.relations || [];
      const exact = rels.some(function (r) {
        return r.kind === chk.relKind &&
          matchesAny(ucLabels(spec, r.from), chk.fromMatch) &&
          matchesAny(ucLabels(spec, r.to), chk.toMatch);
      });
      if (exact) return { ok: true, level: 'ok', label: chk.label, detail: '' };
      const inverted = rels.some(function (r) {
        return r.kind === chk.relKind &&
          matchesAny(ucLabels(spec, r.from), chk.toMatch) &&
          matchesAny(ucLabels(spec, r.to), chk.fromMatch);
      });
      const detail = inverted
        ? ('Sens de la flèche inversé ! Rappel UML : `' + (chk.relKind === 'extend' ? 'Extension ..> Base : «extend»' : (chk.relKind === 'include' ? 'Base ..> Inclus : «include»' : 'Spécialisé --|> Général')) + '`.')
        : ('Relation `' + chk.relKind + '` manquante ou mal orientée.');
      return { ok: false, level: 'error', label: chk.label, detail: detail };
    }

    if (chk.kind === 'class') {
      const found = (spec.classes || []).find(function (c) { return matches(c.id, chk.match) || matches(c.name, chk.match); });
      if (!found) return { ok: false, level: 'error', label: chk.label, detail: 'Classe manquante dans le diagramme.' };
      if (chk.requireAbstract && !found.abstract && norm(found.stereotype) !== 'abstract') {
        return { ok: false, level: 'error', label: chk.label, detail: 'La classe « ' + found.name + ' » doit être déclarée abstraite (`abstract ' + found.id + '`).' };
      }
      return { ok: true, level: 'ok', label: chk.label, detail: '' };
    }

    if (chk.kind === 'classRel') {
      const kinds = String(chk.relKind || '').split('|');
      const rels = spec.relations || [];
      const found = rels.find(function (r) {
        if (kinds.indexOf(r.kind) === -1) return false;
        const fwd = matchesAny(classLabels(spec, r.from), chk.fromMatch) && matchesAny(classLabels(spec, r.to), chk.toMatch);
        const rev = (r.kind === 'association') && matchesAny(classLabels(spec, r.from), chk.toMatch) && matchesAny(classLabels(spec, r.to), chk.fromMatch);
        return fwd || rev;
      });
      if (!found) {
        return { ok: false, level: 'error', label: chk.label, detail: 'Relation attendue (' + chk.relKind + ') non trouvée entre ces deux classes.' };
      }
      if (chk.cardMatch) {
        const cards = [found.fromCard, found.toCard, found.multiplicity].filter(Boolean).join(' ');
        if (!matches(cards, chk.cardMatch)) {
          return { ok: false, level: 'error', label: chk.label, detail: 'Relation présente mais cardinalité attendue manquante (`"' + chk.cardMatch.replace(/\\/g, '') + '"`).' };
        }
      }
      return { ok: true, level: 'ok', label: chk.label, detail: '' };
    }

    if (chk.kind === 'participant') {
      const ok = (spec.participants || []).some(function (p) { return matchesAny([p.id, p.label], chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Déclarez ce participant (`actor` ou `participant`).' };
    }

    if (chk.kind === 'seqMinMessages') {
      const n = (spec.messages || []).length;
      const ok = n >= (chk.count || 1);
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : (n + ' message(s) trouvé(s), au moins ' + chk.count + ' attendu(s).') };
    }

    if (chk.kind === 'seqMessage') {
      const ok = (spec.messages || []).some(function (m) { return matches(m.label, chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Message correspondant manquant dans la séquence.' };
    }

    if (chk.kind === 'seqFragment') {
      const ok = (spec.fragments || []).some(function (f) { return f.kind === chk.op; });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : ('Ajoutez un fragment `' + chk.op + ' [condition] ... end`.') };
    }

    if (chk.kind === 'seqRef') {
      const ok = (spec.messages || []).some(function (m) { return m.kind === 'ref' && matches(m.label, chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Ajoutez une référence `ref "..."` vers ce sous-scénario.' };
    }

    if (chk.kind === 'state') {
      const ok = (spec.states || []).some(function (s) { return matchesAny([s.id, s.label], chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'État manquant dans l’automate.' };
    }

    if (chk.kind === 'stateInitial') {
      const ok = (spec.states || []).some(function (s) { return s.initial && matchesAny([s.id, s.label], chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Définissez `initial: true` sous cet état.' };
    }

    if (chk.kind === 'stateFinal') {
      const ok = (spec.states || []).some(function (s) { return s.final && matchesAny([s.id, s.label], chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Marquez au moins un état terminal avec `final: true`.' };
    }

    if (chk.kind === 'stateKind') {
      const ok = (spec.states || []).some(function (s) { return s.kind === chk.kindValue; });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : ('Ajoutez un pseudo-état `' + chk.kindValue + '`.') };
    }

    if (chk.kind === 'stateTransition') {
      const ok = (spec.transitions || []).some(function (t) { return matches(t.label, chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Transition correspondante manquante.' };
    }

    if (chk.kind === 'stateNoDirect') {
      const forbidden = (spec.transitions || []).some(function (t) {
        return matchesAny(stateLabels(spec, t.from), chk.fromMatch) && matchesAny(stateLabels(spec, t.to), chk.toMatch);
      });
      return { ok: !forbidden, level: !forbidden ? 'ok' : 'error', label: chk.label, detail: forbidden ? 'Transition directe interdite par l’énoncé !' : '' };
    }

    if (chk.kind === 'lane') {
      const ok = (spec.lanes || []).some(function (l) { return matchesAny([l.id, l.label], chk.match); });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : 'Déclarez cette partition avec `lane id "Nom"`.' };
    }

    if (chk.kind === 'activityKind') {
      const ok = (spec.nodes || []).some(function (n) { return n.kind === chk.kindValue; });
      return { ok: ok, level: ok ? 'ok' : 'error', label: chk.label, detail: ok ? '' : ('Ajoutez un nœud `' + chk.kindValue + '`.') };
    }

    return { ok: true, level: 'ok', label: chk.label, detail: '' };
  }

  function validate(source, exercise) {
    const spec = Diagram && Diagram.parse ? Diagram.parse(source) : null;
    const genericItems = runGenericChecks(spec);
    const exerciseItems = (exercise && Array.isArray(exercise.checks))
      ? exercise.checks.map(function (chk) { return evalExerciseCheck(spec, chk); })
      : [];

    // Combiner : critères objectifs de l'exercice + erreurs/avertissements génériques
    const combined = exerciseItems.length
      ? exerciseItems.concat(genericItems.filter(function (it) { return !it.ok; }))
      : genericItems;

    const total = exerciseItems.length || genericItems.length;
    const passed = (exerciseItems.length ? exerciseItems : genericItems).filter(function (it) { return it.ok; }).length;
    const hasErrors = combined.some(function (it) { return it.level === 'error'; });
    const hasWarnings = combined.some(function (it) { return it.level === 'warn'; });
    const ok = !hasErrors && passed === total;

    const failedLines = combined.filter(function (it) { return !it.ok; }).map(function (it) {
      return '- [' + it.level.toUpperCase() + '] ' + it.label + (it.detail ? (' : ' + it.detail) : '');
    });
    const summaryText = [
      'Validation déterministe : ' + passed + '/' + total + ' critères validés' + (ok ? ' (CONFORME)' : ' (À CORRIGER)'),
      failedLines.length ? ('Points signalés :\n' + failedLines.join('\n')) : 'Aucune anomalie structurelle détectée.'
    ].join('\n');

    return {
      ok: ok,
      hasErrors: hasErrors,
      hasWarnings: hasWarnings,
      spec: spec,
      passed: passed,
      total: total,
      items: combined,
      summaryText: summaryText
    };
  }

  return { validate: validate };
});
