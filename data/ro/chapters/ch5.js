window.RO_CHAPTERS = window.RO_CHAPTERS || [];
window.RO_CHAPTERS.push({
  id: 'ch5',
  number: 5,
  title: 'Programmation Linéaire en Nombres Entiers (PLNE)',
  duration: '2 h 00',
  tag: 'PLNE & Branch & Bound',
  description: 'Modéliser les problèmes discrets (Sac à dos 0–1), comprendre la relaxation linéaire et ses bornes, voir pourquoi l’arrondissement échoue et maîtriser l’algorithme de Branch & Bound (Séparation et Évaluation).',
  topics: [
    {
      id: 'ch5-plne-relaxation',
      title: 'Sac à dos 0–1, relaxation linéaire et piège de l’arrondissement',
      content: String.raw`## L’essentiel

- Dans de nombreux problèmes réels (choisir un objet ou non, construire un entrepôt, acheter un nombre entier d’avions), les variables de décision ne peuvent pas être fractionnaires : on impose $x_j \in \mathbb{Z}_+$ ou $x_j \in \{0, 1\}$.
- **Trois familles de PLNE** :
  - **PLNE pure** (*Pure IP*) : toutes les variables sont entières ($x_j \in \mathbb{Z}_+$).
  - **PLNE mixte** (*Mixed IP / MIP*) : certaines variables sont entières, d’autres continues ($\ge 0$).
  - **Programmation binaire 0–1** : toutes les variables valent $0$ ou $1$ ($x_j \in \{0, 1\}$), ex. le **problème du sac à dos (*Knapsack*)**.

## Exemple introductif : le problème du sac à dos (RO_06_IP, Diapos 3–5)

Capacité maximale du sac : **$11\text{ kg}$**. On souhaite maximiser la valeur totale emportée :

| Objet | 1. Guitare | 2. PC | 3. Téléphone | 4. Livre | 5. Tablette |
|---|---:|---:|---:|---:|---:|
| **Valeur** | $2$ | $3$ | $4$ | $1$ | $3$ |
| **Poids (kg)** | $4$ | $5$ | $3$ | $1$ | $4$ |

$$\max Z = 2x_1 + 3x_2 + 4x_3 + x_4 + 3x_5 \quad \text{s.c.} \quad 4x_1 + 5x_2 + 3x_3 + x_4 + 4x_5 \le 11, \quad x_i \in \{0, 1\}$$

Si l’on remplace $x_i \in \{0, 1\}$ par $0 \le x_i \le 1$ (**relaxation linéaire**), le Simplexe donne $x_2 = 3/5 = 60\%$ du PC ($z' = 11$), ce qui n’a aucun sens physique ! Et énumérer toutes les $2^n$ combinaisons devient impossible dès que $n$ grandit ($2^{50} > 10^{15}$).

## Propriétés fondamentales de la relaxation linéaire

:::definition Relaxation linéaire et bornes
La **relaxation linéaire** d’un PNE s’obtient en **supprimant la contrainte d’intégralité** ($x_i \in \mathbb{Z}_+ \to x_i \ge 0$, et $x_i \in \{0,1\} \to 0 \le x_i \le 1$). Soient $z^*$ l’optimum du PNE et $z'$ celui de sa relaxation :
1. **En maximisation** : $z^* \le z'$ (la relaxation donne une **borne supérieure**).
2. **En minimisation** : $z^* \ge z'$ (la relaxation donne une **borne inférieure**).
3. **Cas miraculeux** : si la solution optimale de la relaxation est **entière**, elle est automatiquement **optimale pour le PNE** !
4. Si la relaxation est **infaisable**, le PNE l’est aussi.
:::

## Pourquoi il ne faut JAMAIS simplement arrondir la solution relaxée !

Considérons le PNE du cours (**RO_06_IP**, diapo 12) :
$$\max Z = 8x_1 + 5x_2 \quad \text{s.c.} \quad x_1 + x_2 \le 6, \quad 9x_1 + 5x_2 \le 45, \quad x_1, x_2 \in \mathbb{Z}_+$$

La relaxation linéaire atteint son optimum en $x' = (3{,}75,\; 2{,}25)$ ($z' = 41{,}25$). Observez sur le graphique les **points entiers** (pastilles bleues) :
- Arrondir à $(4, 2)$ ou $(4, 3)$ donne des points **hors région** (infaisables !).
- Arrondir à $(3, 3)$ ($Z = 39$) ou $(3, 2)$ ($Z = 34$) donne des points réalisables mais **sous-optimaux**.
- La **vraie solution optimale entière** est **$x^* = (5, 0)$** avec **$Z^* = 40$** : pourtant loin de $(3{,}75, 2{,}25)$ !

:::ro-visual Piège de l’arrondissement · Points entiers vs Relaxation linéaire (RO_06 Diapo 12)
{
  "type": "lp2d",
  "title": "PNE : max 8x₁ + 5x₂ · Relaxation (3.75, 2.25) vs Optimum entier (5, 0)",
  "xMax": 7,
  "yMax": 7,
  "showLattice": true,
  "constraints": [
    { "a": 1, "b": 1, "rhs": 6, "op": "<=", "label": "x₁ + x₂ = 6", "labelT": 0.25, "labelDx": 32 },
    { "a": 9, "b": 5, "rhs": 45, "op": "<=", "label": "9x₁ + 5x₂ = 45", "labelT": 0.62, "labelDx": 44 }
  ],
  "objective": { "c1": 8, "c2": 5, "sense": "max", "zOpt": 40, "zMin": 15, "zMax": 45, "label": "8x₁ + 5x₂" },
  "vertices": [
    { "x": 3.75, "y": 2.25, "label": "Relaxation (3.75, 2.25) z'=41.25", "dx": 10, "dy": -8 },
    { "x": 4, "y": 2, "label": "(4,2) infaisable", "infeasible": true, "dx": 8, "dy": 12 },
    { "x": 3, "y": 3, "label": "(3,3) Z=39", "dx": -10, "dy": -8 },
    { "x": 5, "y": 0, "label": "Optimum entier (5,0) Z*=40", "optimal": true, "dx": -8, "dy": -14 }
  ],
  "note": "Les points bleus représentent les solutions entières réalisables. L'optimum entier (5,0) ne s'obtient jamais par simple arrondissement de (3.75, 2.25) !"
}
:::

:::source Support officiel · Cours RO_06_IP (Diapos 3, 9 & 12)
- assets/ro/cours/ro06-p03-sacados.webp | Diapo 3 : Présentation du problème du sac à dos (Knapsack)
- assets/ro/cours/ro06-p09-relaxation.webp | Diapo 9 : Définition de la relaxation linéaire d’un PNE
- assets/ro/cours/ro06-p12-arrondi.webp | Diapo 12 : Contre-exemple classique montrant l’échec de l’arrondissement
:::`,
    },
    {
      id: 'ch5-branch-and-bound',
      title: 'Algorithme Branch & Bound (Séparation et Évaluation)',
      content: String.raw`## L’essentiel

L’algorithme **Branch & Bound** (*Séparation et Évaluation*) trouve la **solution optimale exacte** d’un PLNE sans énumérer toutes les solutions entières :

1. **Résoudre la relaxation linéaire** du problème courant ($P_k$).
2. **Séparation (*Branching*)** : si une variable entière $x_i$ prend une valeur fractionnaire $v$ (ex. $x_1 = 2{,}75$), on exclut la bande ouverte $]2, 3[$ qui ne contient aucun entier en créant **deux sous-problèmes** :
   $$P_{\text{gauche}} : \text{ajouter } x_i \le \lfloor v \rfloor \qquad \text{et} \qquad P_{\text{droite}} : \text{ajouter } x_i \ge \lceil v \rceil$$
   *(Attention : chaque sous-problème hérite de TOUTES les contraintes de ses ancêtres dans l’arbre !)*
3. **Critères d’arrêt / élagage d’un nœud (*Bounding*)** : on ne branche plus un nœud $P_k$ dès qu’un des **3 cas** survient :
   - **Cas A (Infaisable)** : le sous-problème n’a pas de solution réalisable.
   - **Cas B (Solution entière)** : toutes les variables requises sont entières $\implies$ candidat entier ! On met à jour la **meilleure borne inférieure connue** $Z_{\text{inc}}$ (en $\max$).
   - **Cas C (Élagage par borne / *Bounding*)** : en maximisation, si la valeur relaxée $z_k \le Z_{\text{inc}}$, **aucun descendant** de $P_k$ ne pourra battre $Z_{\text{inc}}$ (car ajouter des contraintes ne peut que faire diminuer $z$) $\implies$ on **coupe** la branche !

## Exemple complet du cours : $\max 3x_1 + x_2$ s.c. $4x_1 + 2x_2 \le 11$ (RO_06_IP, Diapos 16–29)

Suivons l’arbre complet construit pas à pas dans le cours :

:::ro-visual Arbre complet de Branch & Bound · P1 à P7 (Cours RO_06 Diapos 28–29)
{
  "type": "bnb",
  "title": "Arbre de Branch & Bound : max 3x₁ + x₂ s.c. 4x₁ + 2x₂ ≤ 11, xᵢ ∈ ℤ₊",
  "width": 660,
  "height": 420,
  "boxW": 156,
  "boxH": 64,
  "nodes": [
    { "id": "P1", "x": 330, "y": 46, "title": "P1 (Relaxation)", "sol": "x' = (11/4, 0) = (2.75, 0)", "z": "z₁ = 33/4 = 8.25", "status": "branch" },
    { "id": "P2", "x": 195, "y": 152, "title": "P2 (Brancher x₂)", "sol": "x' = (2, 3/2) = (2, 1.5)", "z": "z₂ = 15/2 = 7.5", "status": "branch" },
    { "id": "P3", "x": 495, "y": 152, "title": "P3 · Infaisable ✕", "sol": "4x₁+2x₂ ≤ 11 & x₁ ≥ 3", "z": "Région vide (∅)", "status": "infeasible" },
    { "id": "P4", "x": 100, "y": 262, "title": "P4 · OPTIMAL ★", "sol": "x* = (2, 1) entière", "z": "z₄ = 7 (Incumbent)", "status": "optimal" },
    { "id": "P5", "x": 325, "y": 262, "title": "P5 (Brancher x₁)", "sol": "x' = (7/4, 2) = (1.75, 2)", "z": "z₅ = 29/4 = 7.25 > 7", "status": "branch" },
    { "id": "P6", "x": 225, "y": 374, "title": "P6 · Élagué (Borne)", "sol": "x' = (1, 7/2) = (1, 3.5)", "z": "z₆ = 6.5 < z₄ = 7", "status": "pruned" },
    { "id": "P7", "x": 445, "y": 374, "title": "P7 · Infaisable ✕", "sol": "x₁ = 2, x₂ ≥ 2 ⇒ 12 > 11", "z": "Région vide (∅)", "status": "infeasible" }
  ],
  "edges": [
    { "from": "P1", "to": "P2", "label": "x₁ ≤ 2" },
    { "from": "P1", "to": "P3", "label": "x₁ ≥ 3" },
    { "from": "P2", "to": "P4", "label": "x₂ ≤ 1" },
    { "from": "P2", "to": "P5", "label": "x₂ ≥ 2" },
    { "from": "P5", "to": "P6", "label": "x₁ ≤ 1" },
    { "from": "P5", "to": "P7", "label": "x₁ ≥ 2" }
  ],
  "note": "Sur P6, bien que x₂ = 3.5 ne soit pas entier, on n'a PAS besoin de brancher : z₆ = 6.5 < 7 = z₄, donc P4 = (2, 1) est prouvé optimal !"
}
:::

### Synthèse des sous-problèmes

| Nœud | Contraintes ajoutées (cumulées) | Solution relaxée $x'$ | Valeur $z'$ | Décision |
|---|---|---|---:|---|
| **$P_1$** | *(aucune)* | $(2{,}75,\; 0)$ | $8{,}25$ | $x_1$ fractionnaire $\to$ brancher $x_1 \le 2$ / $x_1 \ge 3$ |
| **$P_2$** | $x_1 \le 2$ | $(2,\; 1{,}5)$ | $7{,}50$ | $x_2$ fractionnaire $\to$ brancher $x_2 \le 1$ / $x_2 \ge 2$ |
| **$P_3$** | $x_1 \ge 3$ | · | (| **Infaisable** ($4(3) = 12 > 11$)) Arrêt |
| **$P_4$** | $x_1 \le 2,\; x_2 \le 1$ | **$(2,\; 1)$** | **$7$** | **Entière !** Borne inc. $Z_{\text{inc}} = 7$ |
| **$P_5$** | $x_1 \le 2,\; x_2 \ge 2$ | $(1{,}75,\; 2)$ | $7{,}25$ | $7{,}25 > 7 \implies$ peut encore battre $P_4$, brancher $x_1$ |
| **$P_6$** | $x_1 \le 1,\; x_2 \ge 2$ | $(1,\; 3{,}5)$ | $6{,}50$ | **Élagué (Bounding)** car $6{,}50 < 7$ ! |
| **$P_7$** | $x_1 \le 2,\; x_1 \ge 2,\; x_2 \ge 2$ | · | · | **Infaisable** ($x_1 = 2, x_2 \ge 2 \implies 4x_1+2x_2 \ge 12 > 11$) |

:::exam À retenir pour l’examen
- **Ne jamais oublier l’héritage des contraintes** : dans $P_7$, on a à la fois $x_1 \le 2$ (hérité de $P_2$), $x_2 \ge 2$ (hérité de $P_5$) et $x_1 \ge 2$ (nouveau) $\implies x_1 = 2$.
- **Justification de l’élagage** : citez toujours explicitement la comparaison $z_{\text{relax}} \le Z_{\text{inc}}$ (en $\max$) car tout branchement ajoute des contraintes et ne peut donc qu’abaisser la valeur optimale.
:::

:::source Support officiel · Cours RO_06_IP (Diapos 13, 28 & 29)
- assets/ro/cours/ro06-p13-bnb-principe.webp | Diapo 13 : Découpage géométrique de la région par séparation x₁ ≤ 3 et x₁ ≥ 4
- assets/ro/cours/ro06-p28-bnb-arbre.webp | Diapo 28 : Arbre de branchement complet P1 à P7
- assets/ro/cours/ro06-p29-bounding.webp | Diapo 29 : Explication du principe de Bounding (élagage de P6 grâce à P4)
:::`,
    }
  ]
});
