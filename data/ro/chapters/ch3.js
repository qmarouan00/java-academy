window.RO_CHAPTERS = window.RO_CHAPTERS || [];
window.RO_CHAPTERS.push({
  id: 'ch3',
  number: 3,
  title: 'Algorithme du Simplexe & Cas Particuliers',
  duration: '3 h 00',
  tag: 'Simplexe & Grand M',
  description: 'Maîtriser la méthode du tableau du Simplexe, les deux critères de Dantzig, le pivotage de Gauss-Jordan, les variables non signées, la méthode du Grand M et la lecture des 5 cas de solutions dans le tableau.',
  topics: [
    {
      id: 'ch3-simplexe-tableau',
      title: 'Méthode du tableau du Simplexe et critères de Dantzig',
      content: String.raw`## L’essentiel

L’**algorithme du Simplexe** (George Dantzig, 1947) part d’une **SBR initiale** (en général l’origine $x_j = 0, e_i = b_i$) et se déplace d’un sommet à un **sommet adjacent améliorant $Z$** jusqu’à atteindre l’optimum :

1. **Test d’optimalité (ligne $-Z$)** : on écrit l’objectif sous la forme $-Z + c_1 x_1 + \dots + c_n x_n = 0$.
   - Si **tous les coefficients** dans la ligne $-Z$ sont **$\le 0$**, la solution actuelle est **optimale** (STOP !).
2. **1er critère de Dantzig (Variable entrante)** : choisir la variable hors base ayant le **coefficient strictement positif le plus grand** dans la ligne $-Z$. C’est la **colonne pivot**.
3. **2e critère de Dantzig (Variable sortante)** : pour chaque ligne $i$ où le coefficient $a_{ij}$ dans la colonne pivot est **strictement positif ($a_{ij} > 0$)**, calculer le rapport $\theta_i = \frac{b_i}{a_{ij}}$. La ligne donnant le **plus petit rapport positif ou nul** désigne la **variable sortante** et la **ligne pivot**.
4. **Pivotage (Gauss-Jordan)** : l’intersection (ligne pivot, colonne pivot) est le **pivot $p$**. On transforme sa colonne en vecteur unitaire $[0, \dots, 1, \dots, 0]^T$ :
   - Nouvelle ligne pivot : $L_{\text{piv}}' \leftarrow \frac{1}{p} L_{\text{piv}}$
   - Autres lignes $k \neq \text{piv}$ (y compris $-Z$) : $L_k' \leftarrow L_k - a_{kj} \cdot L_{\text{piv}}'$

## Déroulement complet sur l’exemple du cours (RO_03, Diapos 23–35)

$$\max Z = 3x_1 + 2x_2 \quad \text{s.c.} \quad \begin{cases} 2x_1 + x_2 + e_1 = 9 \\ x_1 + 2x_2 + e_2 = 9 \\ x_1, x_2, e_1, e_2 \ge 0 \end{cases}$$

### Tableau initial (Itération 0) : $x_1$ entre, $e_1$ sort, pivot $= 2$

:::simplex Itération 0 · SBR initiale $(0, 0, 9, 9)$, $Z = 0$
| Base | [enter]$x_1$ | $x_2$ | $e_1$ | $e_2$ | [rhs]$C$ | [ratio]Ratio $\theta_i$ |
|---|---:|---:|---:|---:|---:|---:|
| [leave]$e_1$ | [pivot]$2$ | $1$ | $1$ | $0$ | $9$ | [min]$9/2 = 4{,}5$ |
| $e_2$ | $1$ | $2$ | $0$ | $1$ | $9$ | $9/1 = 9$ |
| [obj]$-Z$ | $3$ | $2$ | $0$ | $0$ | $0$ | · |

Opérations de pivotage : $L_1' \leftarrow \frac{1}{2} L_1$, puis $L_2' \leftarrow L_2 - 1 \cdot L_1'$ et $L_3' \leftarrow L_3 - 3 \cdot L_1'$.
:::

### Tableau après Itération 1 : $x_2$ entre, $e_2$ sort, pivot $= 3/2$

:::simplex Itération 1 · SBR $(9/2, 0, 0, 9/2)$, $Z = 27/2 = 13{,}5$
| Base | $x_1$ | [enter]$x_2$ | $e_1$ | $e_2$ | [rhs]$C$ | [ratio]Ratio $\theta_i$ |
|---|---:|---:|---:|---:|---:|---:|
| $x_1$ | $1$ | $1/2$ | $1/2$ | $0$ | $9/2$ | $(9/2)/(1/2) = 9$ |
| [leave]$e_2$ | $0$ | [pivot]$3/2$ | $-1/2$ | $1$ | $9/2$ | [min]$(9/2)/(3/2) = 3$ |
| [obj]$-Z$ | $0$ | $1/2$ | $-3/2$ | $0$ | $-27/2$ | · |

Opérations : $L_2'' \leftarrow \frac{2}{3} L_2'$, puis $L_1'' \leftarrow L_1' - \frac{1}{2} L_2''$ et $L_3'' \leftarrow L_3' - \frac{1}{2} L_2''$.
:::

### Tableau final (Itération 2) : Tous les coefficients de $-Z$ sont $\le 0$ !

:::simplex Itération 2 · Tableau optimal
| Base | $x_1$ | $x_2$ | $e_1$ | $e_2$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|
| $x_1$ | $1$ | $0$ | $2/3$ | $-1/3$ | [ok]$3$ |
| $x_2$ | $0$ | $1$ | $-1/3$ | $2/3$ | [ok]$3$ |
| [obj]$-Z$ | $0$ | $0$ | $-4/3$ | $-1/3$ | [opt]$-15$ |

**Lecture de la solution optimale** : $x_1^* = 3$, $x_2^* = 3$, $e_1 = e_2 = 0$, et comme la dernière ligne représente $-Z = -15$, on obtient **$Z^* = 15$**.
:::

:::piege Erreur n°1 à l’examen : le signe de $Z^*$ et les ratios négatifs !
- Dans la convention du cours ($-Z + c^T x = 0$), la case en bas à droite contient **$-Z$** (ici $-15 \implies Z^* = 15$).
- Pour le 2e critère de Dantzig, on ne divise **JAMAIS** par un coefficient **négatif ou nul** ($a_{ij} \le 0$) : on ignore la ligne correspondante (·).
:::

:::source Support officiel · Cours RO_03 (Diapos 26, 27, 30 & 34)
- assets/ro/cours/ro03-p26-dantzig1.webp | Diapo 26 : Premier critère de Dantzig (choix de la variable entrante)
- assets/ro/cours/ro03-p27-dantzig2.webp | Diapo 27 : Deuxième critère de Dantzig (choix de la variable sortante)
- assets/ro/cours/ro03-p30-tableau1.webp | Diapo 30 : Simplexe en tableau : Itération 1
- assets/ro/cours/ro03-p34-tableau2.webp | Diapo 34 : Simplexe en tableau : Itération 2 et solution optimale
:::`,
    },
    {
      id: 'ch3-grand-m',
      title: 'Variables non signées et Méthode du Grand M',
      content: String.raw`## L’essentiel

- **Variable non signée ($x_k \in \mathbb{R}$)** : on pose $x_k = x_k^+ - x_k^-$ avec $x_k^+, x_k^- \ge 0$. Dans toute SBR, au moins une des deux vaut $0$ (car leurs colonnes sont opposées donc linéairement dépendantes).
- **Pourquoi l’origine échoue pour $\ge$ ou $=$ ?**
  - Pour $x_1 + 2x_2 \ge 9$, la forme standard donne $x_1 + 2x_2 - e_2 = 9$. Si $x_1 = x_2 = 0$, on obtient $e_2 = -9 < 0$ (non réalisable !).
  - Pour une contrainte d’égalité $x_1 + x_2 = 10$, il n’y a aucune variable d’écart pour former la base initiale.
- **Astuce de la Méthode du Grand $M$** :
  1. On ajoute une **variable artificielle** $+V_i \ge 0$ dans chaque contrainte de type $\ge$ (après avoir rendu $b_i \ge 0$) ou de type $=$.
  2. On pénalise chaque $V_i$ dans la fonction objectif ($\max$) par **$-M \cdot V_i$** où $M \gg 0$ est une constante arbitrairement grande :
     $$\max Z = c^T x - M \sum V_i$$
  3. **Étape indispensable avant l’itération 1** : pour que les $V_i$ forment une base canonique, il faut **annuler leurs coefficients $-M$ dans la ligne $-Z$** en effectuant $L_{-Z} \leftarrow L_{-Z} + M \cdot L_{V_i}$ pour chaque ligne artificielle !
  4. **Conclusion à l’optimum** : si tous les $V_i = 0$, la solution trouvée est optimale ; si un $V_i > 0$ reste en base à l’optimum, le PL **n’a aucune solution réalisable**.

## Exemple du cours : Grand $M$ sur $2x_1 + x_2 \le 9,\; x_1 + 2x_2 \ge 9$ (RO_04, Diapos 44–50)

Forme standard pénalisée :
$$\max Z = 3x_1 + 2x_2 - M V \quad \text{s.c.} \quad \begin{cases} 2x_1 + x_2 + e_1 = 9 \\ x_1 + 2x_2 - e_2 + V = 9 \end{cases}$$

### Initialisation canonique : éliminer $-M$ de la colonne $V$ ($L_3' \leftarrow L_3 + M \cdot L_2$)

:::simplex Tableau initial canonique (après $L_3' \leftarrow L_3 + M \cdot L_2$)
| Base | $x_1$ | [enter]$x_2$ | $e_1$ | $e_2$ | $V$ | [rhs]$C$ | [ratio]Ratio |
|---|---:|---:|---:|---:|---:|---:|---:|
| $e_1$ | $2$ | $1$ | $1$ | $0$ | $0$ | $9$ | $9/1 = 9$ |
| [leave]$V$ | $1$ | [pivot]$2$ | $0$ | $-1$ | $1$ | $9$ | [min]$9/2 = 4{,}5$ |
| [obj]$-Z$ | $3 + M$ | $2 + 2M$ | $0$ | $-M$ | $0$ | $9M$ | · |

Comme $M$ est très grand, $2 + 2M > 3 + M > 0 \implies$ **$x_2$ entre** et **$V$ sort** (pivot $= 2$). Dès que $V$ quitte la base, on atteint une vraie SBR du problème !
:::

:::exam Règle d’or pour la minimisation avec Grand M
Si le problème initial est un **$\min Z$** (comme TD3 Ex. 4), commencez TOUJOURS par transformer en **$\max Z' = -Z$**, puis ajoutez **$-M V_i$** à $Z'$ :
$$\min Z = 2x_1 + 3x_2 \implies \max Z' = -2x_1 - 3x_2 - M V_1 - M V_2$$
Ainsi, la règle du tableau ($-Z'$, entrer le plus grand coefficient positif, s’arrêter quand tout est $\le 0$) reste **100 % identique** !
:::

:::source Support officiel · Cours RO_04 (Diapos 36, 43 & 45)
- assets/ro/cours/ro04-p36-nonsigne.webp | Diapo 36 : Décomposition d’une variable non signée en x⁺ − x⁻
- assets/ro/cours/ro04-p43-grandm.webp | Diapo 43 : Principe de la pénalisation −MV dans la méthode du Grand M
- assets/ro/cours/ro04-p45-grandm-ex.webp | Diapo 45 : Opération initiale obligatoire : annuler −M dans la ligne −Z
:::`,
    },
    {
      id: 'ch3-cas-particuliers',
      title: 'Reconnaître les 5 cas de solutions dans le tableau du Simplexe',
      content: String.raw`## L’essentiel

L’un des grands pouvoirs du Simplexe est qu’il **diagnostique automatiquement** les 5 situations particulières directement à la lecture du tableau : sans aucun dessin !

| Cas | Indice exact dans le tableau du Simplexe | Conséquence & action |
|---|---|---|
| **1. Solution optimale unique** | Ligne $-Z$ : tous les coûts $\le 0$, et **toutes les variables hors base** ont un coefficient **strictement négatif ($< 0$)**. | L’optimum est unique et se lit dans la colonne $C$. |
| **2. Infinité de solutions optimales** | Tableau optimal atteint (tous $\le 0$), MAIS au moins une **variable hors base** possède un coefficient **égal à $0$** dans la ligne $-Z$. | En faisant entrer cette variable, on obtient un autre sommet optimal $X^{(2)}$ ; tout segment $\lambda X^{(1)} + (1-\lambda) X^{(2)}$ est optimal ! |
| **3. Problème non réalisable** | Tableau optimal atteint (Grand $M$), MAIS au moins une **variable artificielle $V_i$ reste en base avec une valeur strictement positive** ($V_i > 0$). | Le polyèdre est vide ($\emptyset$), aucune solution réalisable. |
| **4. Solution non bornée** | Une variable entrante $x_j$ a un coefficient $> 0$ dans $-Z$, MAIS **tous les coefficients de sa colonne sont $\le 0$** ($a_{ij} \le 0$ pour tout $i$). | Impossible de calculer un ratio positif : $x_j$ peut croître jusqu’à $+\infty$, donc $Z \to +\infty$. |
| **5. Cas dégénéré** | **Égalité du plus petit rapport** $\theta_i$ entre deux lignes lors du choix de la variable sortante $\implies$ une **variable de base prend la valeur $0$** au tableau suivant. | L’itération suivante peut garder $Z$ constant (risque théorique de cyclage, évité par la règle de Bland). |

## Diagnostic visuel : comment réagir à l’examen ?

:::diagram
type: flow
dir: TB
title: Arbre de décision à la lecture d'un tableau du Simplexe
node check "Tous les coeff. de la ligne −Z sont ≤ 0 ?" [accent]
  shape: diamond
node col "Existe-t-il a_ij > 0 dans la colonne pivot ?" [amber]
  shape: diamond
node unb "Solution NON BORNÉE" [red]
  sub: STOP (Z → +∞)
node ratio "Calculer min(b_i / a_ij)" [default]
  sub: Égalité = Dégénérescence possible
node art "Une variable artificielle V_i > 0 en base ?" [amber]
  shape: diamond
node inf "Problème NON RÉALISABLE (∅)" [red]
  sub: STOP (aucune solution)
node zero "Une variable hors base a un coeff. = 0 dans −Z ?" [amber]
  shape: diamond
node mult "INFINITÉ de solutions optimales" [green]
  sub: Segment / face optimale
node uniq "Solution optimale UNIQUE" [green]
  sub: Lire x* et Z* dans colonne C

check -> col : Non (max > 0)
col -> unb : Non (tous ≤ 0)
col -> ratio : Oui → Pivoter
check -> art : Oui (optimum)
art -> inf : Oui
art -> zero : Non
zero -> mult : Oui
zero -> uniq : Non
:::

:::source Support officiel · Cours RO_04 (Diapos 56, 58 & 60)
- assets/ro/cours/ro04-p56-cas-infini.webp | Diapo 56 : Cas 2 : Variable hors base à coefficient 0 dans −Z (infinité de solutions)
- assets/ro/cours/ro04-p58-cas-nonborne.webp | Diapo 58 : Cas 4 : Colonne pivot entièrement ≤ 0 (solution non bornée)
- assets/ro/cours/ro04-p60-degenere.webp | Diapo 60 : Cas 5 : Égalité des rapports et dégénérescence
:::`,
    }
  ]
});
