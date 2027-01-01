window.RO_CHAPTERS = window.RO_CHAPTERS || [];
window.RO_CHAPTERS.push({
  id: 'ch2',
  number: 2,
  title: 'Résolution Graphique & Forme Standard',
  duration: '2 h 30',
  tag: 'Géométrie & SBR',
  description: 'Résoudre un Programme Linéaire à deux variables dans le plan, reconnaître les 4 configurations géométriques, mettre un PL sous forme standard et relier points extrêmes et Solutions de Base Réalisables (SBR).',
  topics: [
    {
      id: 'ch2-resolution-graphique',
      title: 'Région réalisable et méthode de la droite iso-profit',
      content: String.raw`## L’essentiel

- La **résolution graphique** s’applique aux PL à **2 variables** ($x_1, x_2$) et se déroule en **2 étapes** :
  1. **Déterminer la région réalisable** : chaque contrainte $a x_1 + b x_2 \le c$ définit un **demi-plan** délimité par la droite frontière $a x_1 + b x_2 = c$. On teste un point (souvent l’origine $(0,0)$) pour savoir quel côté conserver. L’intersection de tous les demi-plans forme un **polyèdre convexe**.
  2. **Trouver l’optimum avec la fonction objectif** : on trace une **droite iso-profit** $Z = c_1 x_1 + c_2 x_2$ (de pente $s = -c_1/c_2$) puis on la translate parallèlement dans le sens qui **augmente $Z$** (en $\max$) ou **diminue $Z$** (en $\min$) jusqu’au dernier point de contact avec la région réalisable.

## Exemple fil rouge interactif : $\max Z = 3x_1 + 2x_2$

Considérons le programme de l’usine (Cours **RO_02**, diapos 5, 11–12) :
$$\begin{aligned}
\max \; Z &= 3x_1 + 2x_2 \\
\text{s.c. } &\begin{cases}
2x_1 + x_2 \le 9 \\
x_1 + 2x_2 \le 9 \\
x_1, x_2 \ge 0
\end{cases}
\end{aligned}$$

Déplacez le curseur ci-dessous pour faire glisser la droite iso-profit $3x_1 + 2x_2 = Z$ jusqu’au sommet optimal $(3, 3)$ :

:::ro-visual Solution optimale unique · Usine (Cours RO_02)
{
  "type": "lp2d",
  "title": "Résolution graphique : max Z = 3x₁ + 2x₂",
  "xMax": 10,
  "yMax": 10,
  "xLabel": "x₁",
  "yLabel": "x₂",
  "constraints": [
    { "a": 2, "b": 1, "rhs": 9, "op": "<=", "label": "2x₁ + x₂ = 9", "labelT": 0.28, "labelDx": 34 },
    { "a": 1, "b": 2, "rhs": 9, "op": "<=", "label": "x₁ + 2x₂ = 9", "labelT": 0.65, "labelDy": -10 }
  ],
  "objective": { "c1": 3, "c2": 2, "sense": "max", "zOpt": 15, "zMin": 0, "zMax": 22, "label": "3x₁ + 2x₂" },
  "vertices": [
    { "x": 0, "y": 0, "label": "(0,0) Z=0", "dx": 8, "dy": -8 },
    { "x": 4.5, "y": 0, "label": "(4.5,0) Z=13.5", "dx": 6, "dy": -10 },
    { "x": 0, "y": 4.5, "label": "(0,4.5) Z=9", "dx": 10, "dy": 4 },
    { "x": 3, "y": 3, "label": "Optimum (3,3) · Z*=15", "optimal": true, "dx": 12, "dy": -8 }
  ],
  "note": "La droite de pente -3/2 quitte la région réalisable au sommet (3, 3), intersection de 2x₁ + x₂ = 9 et x₁ + 2x₂ = 9."
}
:::

### Calcul algébrique des sommets

| Sommet | Droites intersectées | Coordonnées $(x_1, x_2)$ | Valeur $Z = 3x_1 + 2x_2$ |
|---|---|---:|---:|
| $O$ | $x_1 = 0$ et $x_2 = 0$ | $(0, 0)$ | $0$ |
| $A$ | $x_1 = 0$ et $x_1 + 2x_2 = 9$ | $(0, 4{,}5)$ | $9$ |
| $B$ | $2x_1 + x_2 = 9$ et $x_2 = 0$ | $(4{,}5, 0)$ | $13{,}5$ |
| **$C^*$** | **$2x_1 + x_2 = 9$ et $x_1 + 2x_2 = 9$** | **$(3, 3)$** | **$15$ (Max)** |

:::source Support officiel · Cours RO_02 (Diapos 4, 5 & 11)
- assets/ro/cours/ro02-p04-demiplan.webp | Diapo 4 : Détermination du demi-plan réalisable pour 2x + y ≤ 9
- assets/ro/cours/ro02-p05-bornee.webp | Diapo 5 : Intersection des contraintes formant une région bornée
- assets/ro/cours/ro02-p11-unique.webp | Diapo 11 : Pente de la droite objectif et tracé initial
:::`,
    },
    {
      id: 'ch2-cas-graphiques',
      title: 'Les 4 configurations possibles d’un Programme Linéaire',
      content: String.raw`## L’essentiel

Tout Programme Linéaire se trouve nécessairement dans l’un des **4 cas suivants** :

| Cas | Géométrie de la région & de la droite $Z$ | Exemple du cours **RO_02** |
|---|---|---|
| **1. Solution optimale unique** | La droite $Z$ quitte le polyèdre en un **seul sommet**. | $\max 3x_1 + 2x_2$ sous $2x_1+x_2 \le 9,\; x_1+2x_2 \le 9 \implies (3,3)$. |
| **2. Infinité de solutions optimales** | La droite $Z$ est **parallèle** à une contrainte active au bord optimal : tout le **segment** entre deux sommets est optimal ! | $\max 4x_1 + 2x_2$ sous $2x_1+x_2 \le 9,\; x_1+2x_2 \le 9$ (pente $-2$ identique à $2x_1+x_2=9$). |
| **3. Solution non bornée** | La région est ouverte dans le sens d’amélioration de $Z$ : on peut faire tendre $Z \to +\infty$ (en max) ou $-\infty$ (en min). | $\max 3x_1 + 2x_2$ sous $2x_1+x_2 \ge 9,\; x_1+2x_2 \ge 9$. |
| **4. Problème infaisable** | L’intersection des demi-plans est **vide** ($\emptyset$) : aucune solution ne satisfait toutes les contraintes à la fois. | $2x_1+x_2 \le 4$ et $x_1+2x_2 \ge 9$ ($x_1, x_2 \ge 0$). |

## Visualisations comparées : Infinité de solutions vs Non borné vs Infaisable

### Cas 2 : Infinité de solutions optimales (droite $Z$ parallèle à $2x_1 + x_2 = 9$)

Lorsque l’objectif devient $\max Z = 4x_1 + 2x_2$, on a $4x_1 + 2x_2 = 2(2x_1 + x_2)$. Tout point du segment reliant $(3, 3)$ à $(4{,}5, 0)$ donne la même valeur maximale $Z^* = 18$ !

:::ro-visual Cas 2 · Infinité de solutions optimales (Cours RO_02 Diapo 13)
{
  "type": "lp2d",
  "title": "Infinité de solutions : max Z = 4x₁ + 2x₂ (segment optimal en vert)",
  "xMax": 10,
  "yMax": 10,
  "constraints": [
    { "a": 2, "b": 1, "rhs": 9, "op": "<=", "label": "2x₁ + x₂ = 9 (parallèle à Z)", "labelT": 0.22, "labelDx": 58 },
    { "a": 1, "b": 2, "rhs": 9, "op": "<=", "label": "x₁ + 2x₂ = 9", "labelT": 0.65, "labelDy": -10 }
  ],
  "objective": { "c1": 4, "c2": 2, "sense": "max", "zOpt": 18, "zMin": 0, "zMax": 24, "label": "4x₁ + 2x₂" },
  "optimalSegment": [[3, 3], [4.5, 0]],
  "vertices": [
    { "x": 3, "y": 3, "label": "(3,3) · Z*=18", "optimal": true, "dx": 10, "dy": -8 },
    { "x": 4.5, "y": 0, "label": "(4.5,0) · Z*=18", "optimal": true, "dx": 8, "dy": -10 }
  ],
  "note": "Tout point λ(3,3) + (1−λ)(4.5,0) avec λ ∈ [0,1] est optimal avec Z* = 18."
}
:::

### Cas 3 & Cas 4 : Solution non bornée et région vide

:::ro-visual Cas 3 · Solution non bornée (Cours RO_02 Diapo 14)
{
  "type": "lp2d",
  "title": "Région non bornée : max Z = 3x₁ + 2x₂ sous 2x₁+x₂ ≥ 9, x₁+2x₂ ≥ 9",
  "xMax": 10,
  "yMax": 10,
  "unbounded": true,
  "constraints": [
    { "a": 2, "b": 1, "rhs": 9, "op": ">=", "label": "2x₁ + x₂ ≥ 9", "labelT": 0.2, "labelDx": 36 },
    { "a": 1, "b": 2, "rhs": 9, "op": ">=", "label": "x₁ + 2x₂ ≥ 9", "labelT": 0.72, "labelDy": 14 }
  ],
  "objective": { "c1": 3, "c2": 2, "sense": "max", "zOpt": 25, "zMin": 15, "zMax": 40, "label": "3x₁ + 2x₂" },
  "vertices": [
    { "x": 3, "y": 3, "label": "(3,3) Z=15", "dx": -6, "dy": 15 }
  ],
  "note": "On peut pousser la droite Z indéfiniment vers le haut-droite : aucun maximum fini n'existe."
}
:::

:::piege Attention à ne pas confondre « région non bornée » et « solution non bornée » !
Une région réalisable peut être **non bornée** (ouverte vers $+\infty$) et pourtant posséder une **solution optimale finie** si l’on **minimise** un coût à coefficients positifs (ex. TD2 A.3 : $\min 3x_1 + 2x_2$ sous contraintes $\ge$).
:::

:::source Support officiel · Cours RO_02 (Diapos 13, 14 & 15)
- assets/ro/cours/ro02-p13-infinie.webp | Diapo 13 : Nombre infini de solutions optimales (remarque : le segment optimal relie (3,3) à (4.5,0))
- assets/ro/cours/ro02-p14-nonbornee.webp | Diapo 14 : Solution non bornée
- assets/ro/cours/ro02-p15-aucune.webp | Diapo 15 : Région réalisable vide : aucune solution optimale
:::`,
    },
    {
      id: 'ch2-forme-standard',
      title: 'Forme standard, convexité, points extrêmes et SBR',
      content: String.raw`## L’essentiel

Pour passer de la géométrie (limitée à 2 ou 3 variables) à l’**algorithme du Simplexe** (valable pour $n$ variables), on transforme le PL en **forme standard** :

1. **Seconds membres non négatifs** : $b_i \ge 0$ pour toute contrainte $i$ (sinon, multiplier toute la contrainte par $-1$ en inversant le sens de l’inégalité).
2. **Toutes les variables non négatives** : $x_j \ge 0$.
   - Si $x_j \le 0$ : poser $x'_j = -x_j \ge 0$ et remplacer $x_j$ par $-x'_j$.
   - Si $x_j$ est **sans restriction de signe** ($x_j \in \mathbb{R}$) : poser $x_j = x_j^+ - x_j^-$ avec $x_j^+, x_j^- \ge 0$.
3. **Toutes les contraintes sont des égalités** ($Ax = b$) :
   - Contrainte $\le$ : on **ajoute** une **variable d’écart** (*slack*) $+e_i \ge 0$.
   - Contrainte $\ge$ : on **soustrait** une **variable d’excédent** (*surplus*) $-e_i \ge 0$ (et pour le Simplexe initial, on ajoute une variable artificielle $+V_i \ge 0$).

## Règles de conversion en forme standard

| Situation initiale | Transformation exacte | Variables ajoutées |
|---|---|---|
| $a_1 x_1 + a_2 x_2 \le b$ ($b \ge 0$) | $a_1 x_1 + a_2 x_2 + e_i = b$ | $e_i \ge 0$ (écart) |
| $a_1 x_1 + a_2 x_2 \ge b$ ($b \ge 0$) | $a_1 x_1 + a_2 x_2 - e_i = b$ | $e_i \ge 0$ (excédent) |
| $a_1 x_1 + a_2 x_2 \le -b$ ($b > 0$) | Multiplier par $-1 \implies -a_1 x_1 - a_2 x_2 \ge b$, puis $-e_i$ | $e_i \ge 0$ |
| $x_k \le 0$ | Poser $x_k = -x'_k$ | $x'_k \ge 0$ |
| $x_k \in \mathbb{R}$ (non signée) | Poser $x_k = x_k^+ - x_k^-$ | $x_k^+, x_k^- \ge 0$ |
| $\min Z = c^T x$ | $\max Z' = -Z = -c^T x$ (à la fin $Z^* = -Z'^*$) | · |

## Convexité, points extrêmes et Solutions de Base Réalisables (SBR)

:::definition Le pont fondamental entre géométrie et algèbre
- La région réalisable d’un PL est toujours un **ensemble convexe** (pour tous points $M_1, M_2$ de l’ensemble, le segment $[M_1, M_2]$ reste dedans).
- Un **point extrême** (sommet) n’est situé à l’intérieur d’aucun segment contenu dans la région.
- Pour un système standard $Ax = b$ à $m$ équations et $n$ variables ($n \ge m$) :
  - Une **solution de base** s’obtient en fixant **$n - m$ variables hors base à $0$** et en résolvant le système $m \times m$ pour les **$m$ variables de base**.
  - Si toutes les variables de base sont **$\ge 0$**, c’est une **Solution de Base Réalisable (SBR)**.
  - **Théorème fondamental** : il existe une **correspondance bijective** entre les **points extrêmes (sommets)** de la région réalisable et les **SBR**. Deux SBR sont **adjacentes** si leurs bases diffèrent d’**une seule variable** (ce qui correspond à une arête du polyèdre).
:::

### Exemple du cours : $\max 6x_1 + 8x_2$ s.c. $x_1 + 2x_2 \le 10,\; 2x_1 + x_2 \le 12$

Après ajout de $e_1, e_2 \ge 0$, on a $n = 4$ variables et $m = 2$ équations, donc au plus $\binom{4}{2} = 6$ solutions de base :

| Variables hors base ($=0$) | Variables de base | Valeurs $(x_1, x_2, e_1, e_2)$ | Réalisable (SBR) ? | Point extrême |
|---|---|---|---:|---|
| $x_1, x_2$ | $e_1, e_2$ | $(0, 0, 10, 12)$ | **Oui** | $O(0, 0)$ |
| $x_1, e_1$ | $x_2, e_2$ | $(0, 5, 0, 7)$ | **Oui** | $A(0, 5)$ |
| $x_1, e_2$ | $x_2, e_1$ | $(0, 12, -14, 0)$ | Non ($e_1 < 0$) | Hors polyèdre |
| $x_2, e_1$ | $x_1, e_2$ | $(10, 0, 0, -8)$ | Non ($e_2 < 0$) | Hors polyèdre |
| $x_2, e_2$ | $x_1, e_1$ | $(6, 0, 4, 0)$ | **Oui** | $C(6, 0)$ |
| $e_1, e_2$ | $x_1, x_2$ | $(\frac{14}{3}, \frac{8}{3}, 0, 0)$ | **Oui** | $B(\frac{14}{3}, \frac{8}{3})$ |

:::source Support officiel · Cours RO_03 (Diapos 3, 4, 10 & 18)
- assets/ro/cours/ro03-p03-standard.webp | Diapo 3 : Les 3 conditions de la forme standard
- assets/ro/cours/ro03-p04-ecart.webp | Diapo 4 : Variables d’écart (≤) et d’excédent (≥)
- assets/ro/cours/ro03-p10-convexe.webp | Diapo 10 : Convexité de la région réalisable et points extrêmes
- assets/ro/cours/ro03-p18-sbr.webp | Diapo 18 : Correspondance un-à-un entre SBR et points extrêmes
:::`,
    }
  ]
});
