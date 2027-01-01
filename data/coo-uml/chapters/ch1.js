window.UML_CHAPTERS = window.UML_CHAPTERS || [];
window.UML_CHAPTERS.push({
  id: 'ch1',
  number: 1,
  title: 'Introduction à l’analyse, COO & UML',
  duration: '2 h 00',
  tag: 'Fondamentaux',
  description: 'Comprendre le cycle de vie d’un logiciel, le rôle de la modélisation, l’origine d’UML 2.5.1, les piliers de la Conception Orientée Objet (objet, classe, encapsulation, héritage, polymorphisme) et les 5 vues / 14 diagrammes UML.',
  topics: [
    {
      id: 'ch1-cycle-vie',
      title: 'Cycle de vie logiciel, participants et rôles',
      modelId: 'ch1-cycle',
      content: `## L’essentiel

- La vie d’un logiciel suit une succession d’étapes maîtrisées appelée **cycle de vie du logiciel** : spécification des besoins, analyse et conception, codage, tests (unitaires, intégration, performance, sécurité), déploiement en production et maintenance.
- Plusieurs modèles de processus existent : **Cascade**, **Cycle en V**, **Spirale**, **UP (Unified Process)** et **Scrum**.
- Deux rôles clés structurent l’amont d’un projet :
  - **Maître d’ouvrage (client)** : exprime et valide les besoins métier.
  - **Maître d’œuvre (équipe technique)** : conçoit et réalise le logiciel (analyste fonctionnel, concepteur/modélisateur, développeur, chef de projet, testeur).

## Chaîne de modélisation

:::diagram
type: flow
dir: LR
title: De la réalité métier à l'implémentation
node r "Réalité métier" [muted]
  sub: Besoins, règles, idées
node a "Analyse" [accent]
  sub: Spécifier le QUOI
node c "Conception" [green]
  sub: Modéliser le COMMENT
node i "Implémentation" [amber]
  sub: Code (Java, C++, Python)
r -> a : Recueil
a -> c : Modèles UML
c -> i : Transcription / AGL
:::

## Analyse vs Conception

| Phase | Rôle principal | Objectif |
|---|---|---|
| **Analyse des besoins** | Analyste fonctionnel | Identifier, clarifier, formaliser et valider les exigences du système (lien métier ↔ technique). |
| **Conception (Modélisation)** | Concepteur / Modélisateur | Produire un **modèle théorique** servant de plan de construction avant le codage. |

:::exam À retenir pour l’examen
- Un **modèle** est une représentation **abstraite et simplifiée** d’un système réel destinée à le décrire, l’expliquer ou le prévoir, et à faciliter la communication entre les intervenants.
- Un même participant peut cumuler plusieurs **rôles** dans un projet.
:::`,
      sampleUml: `type: flow
dir: LR
title: Cycle de vie d'un logiciel
node spec "1. Spécification" [accent]
  sub: Besoins client
node conc "2. Conception" [green]
  sub: Architecture & UML
node code "3. Codage" [amber]
  sub: Implémentation OO
node test "4. Tests"
  sub: Unitaires & intégration
node prod "5. Déploiement & Maintenance" [muted]

spec -> conc
conc -> code
code -> test
test -> prod`
    },
    {
      id: 'ch1-approches-uml',
      title: 'Approche fonctionnelle vs OO et présentation d’UML',
      modelId: 'ch1-uml-origine',
      content: `## L’essentiel

- **Approche fonctionnelle / structurée (1960–1970)** : sépare nettement les **données** et les **traitements** ; le programme est organisé autour de fonctions (ex. Merise, SADT).
- **Approche Orientée Objet (1980–1990)** : organise le système comme une **collection coopérative d’objets** regroupant chacun ses données (attributs) et ses traitements (méthodes).
- **UML (Unified Modeling Language)** est un **langage graphique normalisé par l’OMG** (version **2.5.1**), né en **1997** de la fusion de trois méthodes dominantes : **OOD** (Grady Booch), **OOSE** (Ivar Jacobson) et **OMT** (James Rumbaugh).

## Naissance d’UML

:::diagram
type: flow
dir: LR
title: Fusion fondatrice d'UML (1997)
node ood "OOD (1993)" [accent]
  sub: Grady Booch · Conception
node oose "OOSE (1995)" [green]
  sub: Ivar Jacobson · Cas d'utilisation
node omt "OMT (1996)" [amber]
  sub: James Rumbaugh · Analyse/Conception
node uml "UML 1.0 → 2.5.1" [accent]
  sub: Standard OMG (langage graphique)
ood -> uml
oose -> uml
omt -> uml
:::

## Langage vs Méthode & rôle des AGL

- **UML n’est pas une méthode** (il n’impose pas d’étapes de gestion de projet) : c’est un **langage** doté d’un lexique graphique, d’une syntaxe et d’une sémantique.
- En pratique, on modélise avec un **AGL (Atelier de Génie Logiciel)** (StarUML, Modelio, Visual Paradigm, ArgoUML, PowerAMC) qui permet deux passages complémentaires :
  - **Génération de code (*Forward Engineering*)** : modèle UML → squelettes de classes.
  - **Rétro-ingénierie (*Reverse Engineering*)** : code existant → mise à jour du modèle UML.

:::piege Piège classique
Ne jamais écrire que « UML est une méthode de développement ». UML est un **langage de modélisation** indépendant du langage de programmation (Java, C++, Python…) et utilisable avec différentes méthodes (UP, Scrum, Cycle en V).
:::

:::source Support officiel · Chapitre 1 : Approche OO vs Fonctionnelle (Diapo 28)
- assets/uml/cours/ch1-p28-oo-vs-fonc.webp | Diapo 28 : Comparaison Analyse Orientée Objet vs Analyse Fonctionnelle
:::`,
      sampleUml: `type: flow
dir: LR
title: Aller-retour Modèle UML <-> Code (AGL)
node mod "Modèle UML" [accent]
  sub: Classes, relations, comportements
node code "Code source OO" [green]
  sub: Java / C++ / Python
mod -> code : Génération de code
code -> mod : Rétro-ingénierie (Reverse)`
    },
    {
      id: 'ch1-concepts-vues',
      title: 'Concepts OO, 5 vues et 14 diagrammes UML 2',
      modelId: 'ch1-concepts-oo',
      content: `## L’essentiel

- Les piliers de la modélisation OO sont :
  - **Abstraction** : ne retenir que les caractéristiques pertinentes d’une entité réelle.
  - **Objet** : instance concrète possédant une **identité**, des **attributs** (état) et des **méthodes** (comportement).
  - **Classe** : moule décrivant la structure commune d’un ensemble d’objets.
  - **Encapsulation** : contrôle d’accès aux membres (\`+\` public, \`-\` privé, \`#\` protégé).
  - **Héritage** : relation de généralisation / spécialisation entre classe mère et classe fille.
  - **Polymorphisme** : redéfinition d’une même signature de méthode dans des sous-classes (ex. \`surface()\` dans \`Cercle\`, \`Rectangle\`, \`Triangle\`).
- **UML 2** propose **5 vues** (externe/CU, logique statique, implémentation, processus/dynamique, déploiement) et **14 diagrammes** répartis en **7 structurels (statiques)** et **7 comportementaux (dynamiques)**.

## Taxonomie des 14 diagrammes UML 2

:::diagram
type: tree
title: Les 14 diagrammes d'UML 2 (Statiques vs Dynamiques)
- Diagrammes UML 2 (14) [accent]
  - Diagrammes structurels / statiques (7) [green]
    - Diagramme de classes :: obligatoire · structure du système (Ch. 3)
    - Diagramme d'objets :: instances et liens à un instant t (Ch. 3)
    - Diagramme de paquetages :: organisation modulaire (Ch. 2)
    - Diagramme de composants :: modules logiciels
    - Diagramme de déploiement :: architecture matérielle (OÙ)
    - Diagramme de structure composite :: structure interne
    - Diagramme de profils :: extensions UML
  - Diagrammes comportementaux / dynamiques (7) [amber]
    - Diagramme de cas d'utilisation :: besoins acteurs · QUI/QUOI (Ch. 2)
    - Diagramme d'états-transitions :: cycle de vie d'un objet (Ch. 5)
    - Diagramme d'activités :: flux d'actions & processus (Ch. 6)
    - Diagrammes d'interaction (4)
      - Diagramme de séquence :: chronologie des messages (Ch. 4)
      - Diagramme de communication :: liens et messages
      - Diagramme d'interaction global :: vue d'ensemble
      - Diagramme de temps :: contraintes temporelles
:::

## Passerelle avec la POO Java

Les concepts d’encapsulation, d’héritage et de polymorphisme vus ici correspondent directement à la programmation Java du semestre : voir [Java Avancé (Classes & Objets](java.html#ch2-classes-objets) et [Java Avancé) Polymorphisme](java.html#ch2-polymorphisme).

:::exam À retenir pour l’examen
- **5 vues UML** : Vue des CU (*Qui / Quoi*), Vue logique statique (*Comment, objets*), Vue implémentation (*Code / packages*), Vue dynamique / processus (*Concurrence / temps*), Vue déploiement (*Où, matériel*).
- Les **3 diagrammes les plus utilisés** en projet sont : **Cas d’utilisation**, **Classes** et **Séquence**.
:::

:::source Support officiel · Chapitre 1 : 5 Vues & 14 Diagrammes UML 2 (Diapos 39 & 44)
- assets/uml/cours/ch1-p39-5-vues.webp | Diapo 39 : Les 5 vues architecturales d’UML (vue « 4+1 »)
- assets/uml/cours/ch1-p44-14-diagrammes.webp | Diapo 44 : Taxonomie complète des 14 diagrammes UML 2
:::`,
      sampleUml: `type: class
title: Polymorphisme, Forme et sous-classes (Ch. 1)
abstract Forme [accent]
  + surface() : double {abstract}
class Cercle
  - rayon : double
  + surface() : double
class Rectangle
  - largeur : double
  - hauteur : double
  + surface() : double
class Triangle
  - base : double
  - hauteur : double
  + surface() : double

Forme <|-- Cercle
Forme <|-- Rectangle
Forme <|-- Triangle`
    }
  ]
});
