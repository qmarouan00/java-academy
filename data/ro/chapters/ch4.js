window.RO_CHAPTERS = window.RO_CHAPTERS || [];
window.RO_CHAPTERS.push({
  id: 'ch4',
  number: 4,
  title: 'Dualité & Théorème des Écarts Complémentaires',
  duration: '2 h 30',
  tag: 'Dualité PL',
  description: 'Construire le programme dual d’un PL (forme canonique et cas général), comprendre la dualité faible et forte, interpréter les variables duales comme des prix marginaux et appliquer le théorème des écarts complémentaires.',
  topics: [
    {
      id: 'ch4-primal-dual',
      title: 'Des bornes de l’objectif au Programme Linéaire Dual',
      content: String.raw`## L’essentiel

- À tout Programme Linéaire appelé **Primal $(P)$**, on associe de façon unique un second PL appelé **Dual $(D)$**.
- **Intuition (trouver la meilleure borne supérieure sans résoudre le primal)** : si l’on multiplie chaque contrainte $\le$ du primal par un multiplicateur $y_i \ge 0$ et qu’on somme, on obtient une borne supérieure $b^T y$ de $Z = c^T x$ dès que $A^T y \ge c$. Chercher la **plus petite borne supérieure** revient exactement à résoudre le **Dual** :
  $$\min \; w = b^T y \quad \text{s.c.} \quad A^T y \ge c, \;\; y \ge 0$$
- **Correspondance structurelle exacte** :
  - Chaque **contrainte $i$** du primal donne une **variable $y_i$** dans le dual.
  - Chaque **variable $x_j$** du primal donne une **contrainte $j$** dans le dual.
  - La matrice des contraintes est **transposée** ($A \leftrightarrow A^T$) et les vecteurs $b$ et $c$ échangent leurs rôles.

## Passage Primal $\leftrightarrow$ Dual : forme canonique

Pour l’exemple du cours (**RO_05_dualite**, diapo 7) :

$$\begin{aligned}
\text{\textbf{Primal (P)}}:\quad & \max Z = 6x_1 + 5x_2 & \Longleftrightarrow\quad \text{\textbf{Dual (D)}}:\quad & \min w = 5y_1 + 12y_2 \\
\text{s.c.}\quad & \begin{cases} x_1 + x_2 \le 5 \\ 3x_1 + 2x_2 \le 12 \\ x_1, x_2 \ge 0 \end{cases} & & \begin{cases} y_1 + 3y_2 \ge 6 \\ y_1 + 2y_2 \ge 5 \\ y_1, y_2 \ge 0 \end{cases}
\end{aligned}$$

## Tableau universel de passage Primal $\leftrightarrow$ Dual (cas général)

Quand le primal contient des contraintes mixtes ($\le, \ge, =$) ou des variables non standards ($\le 0$, libres $\in \mathbb{R}$), on applique ce tableau symétrique **sans jamais avoir besoin de transformer le primal au préalable** :

| Problème de **Maximisation** ($\max$) | $\longleftrightarrow$ | Problème de **Minimisation** ($\min$) |
|---|:---:|---|
| Fonction objectif $\max \; c^T x$ | $\leftrightarrow$ | Fonction objectif $\min \; b^T y$ |
| Matrice des contraintes $A$ | $\leftrightarrow$ | Matrice transposée $A^T$ |
| Contrainte $i$ de type **$\le$** | $\leftrightarrow$ | Variable duale **$y_i \ge 0$** |
| Contrainte $i$ de type **$\ge$** | $\leftrightarrow$ | Variable duale **$y_i \le 0$** |
| Contrainte $i$ de type **$=$** | $\leftrightarrow$ | Variable duale **$y_i \in \mathbb{R}$** (libre) |
| Variable **$x_j \ge 0$** | $\leftrightarrow$ | Contrainte $j$ de type **$\ge$** |
| Variable **$x_j \le 0$** | $\leftrightarrow$ | Contrainte $j$ de type **$\le$** |
| Variable **$x_j \in \mathbb{R}$** (libre) | $\leftrightarrow$ | Contrainte $j$ de type **$=$** |

:::memo Moyen mnémotechnique (règle « Naturelle vs Inversée »)
- Dans un **$\max$**, la contrainte *naturelle* est $\le$ et la variable *naturelle* est $\ge 0$.
- Dans un **$\min$**, la contrainte *naturelle* est $\ge$ et la variable *naturelle* est $\ge 0$.
- **Naturelle $\leftrightarrow$ Naturelle** ($\le$ en max $\leftrightarrow$ $y_i \ge 0$ en min) ; **Inversée $\leftrightarrow$ Inversée** ($\ge$ en max $\leftrightarrow$ $y_i \le 0$ en min) ; **Égalité $=$ $\leftrightarrow$ Variable libre $\in \mathbb{R}$** !
:::

### Exemple du cas général (RO_05_dualite, diapo 12)

$$\begin{aligned}
\max Z &= 6x_1 + x_2 + 3x_3 \\
\text{s.c. } & 8x_1 + x_2 \le 10, \quad x_2 + x_3 = 4, \quad 6x_1 - 2x_2 + 4x_3 \ge 2 \\
& x_1 \ge 0,\; x_2 \in \mathbb{R},\; x_3 \le 0
\end{aligned}
\quad \Longleftrightarrow \quad
\begin{aligned}
\min w &= 10y_1 + 4y_2 + 2y_3 \\
\text{s.c. } & 8y_1 + 6y_3 \ge 6 \\
& y_1 + y_2 - 2y_3 = 1 \\
& y_2 + 4y_3 \le 3 \\
& y_1 \ge 0,\; y_2 \in \mathbb{R},\; y_3 \le 0
\end{aligned}$$

:::source Support officiel · Cours RO_05_dualite (Diapos 7 & 11)
- assets/ro/cours/ro05-p07-primal-dual.webp | Diapo 7 : Correspondance directe Primal ↔ Dual en forme canonique
- assets/ro/cours/ro05-p11-tableau-general.webp | Diapo 11 : Tableau de passage Primal ↔ Dual dans le cas général
:::`,
    },
    {
      id: 'ch4-theoremes-economie',
      title: 'Théorèmes de dualité et interprétation économique (prix duaux)',
      content: String.raw`## L’essentiel

- **Théorème de dualité faible** : pour toute solution réalisable $X$ du primal ($\max$) et toute solution réalisable $Y$ du dual ($\min$) :
  $$Z(X) = c^T X \;\le\; b^T Y = w(Y)$$
  *Corollaire* : si l’on trouve deux solutions réalisables $X$ et $Y$ telles que **$Z(X) = w(Y)$**, alors $X$ et $Y$ sont **automatiquement optimales** !
- **Théorème de dualité forte** : si l’un des deux problèmes admet une solution optimale finie, l’autre en admet une aussi et leurs valeurs optimales sont **strictement égales** :
  $$Z^* = w^*$$
- **Cas pathologiques (non borné / infaisable)** : si l’un des deux problèmes a un optimum **non borné**, alors l’autre est **infaisable**. *(Attention : la réciproque est fausse · les deux peuvent être simultanément infaisables !)*

## Tableau des 4 combinaisons possibles (Primal vs Dual)

| Primal $(P)$ \ Dual $(D)$ | Optimum fini | Non borné | Infaisable |
|---|:---:|:---:|:---:|
| **Optimum fini** | **Possible** ($Z^* = w^*$) | Impossible | Impossible |
| **Non borné** | Impossible | Impossible | **Possible** |
| **Infaisable** | Impossible | **Possible** | **Possible** |

## Interprétation économique : producteur vs acheteur des ressources

Dans l’exemple agricole du cours (**RO_05_dualite**, diapos 16–20), une exploitation dispose de $340\text{ ha}$ de terrain, $2400\text{ h}$ de travail et $560\text{ h}$ de machinerie pour cultiver 3 fruits ($A, B, C$) rapportant $1100, 1400, 1500$.

- **Primal (Producteur)** : cherche les superficies $(x_A, x_B, x_C)$ **maximisant son bénéfice** sous ses disponibilités.
- **Dual (Acheteur externe)** : propose des **prix unitaires $(y_1, y_2, y_3)$** pour racheter chaque ressource (1 ha, 1 h travail, 1 h machine) afin de **minimiser son coût total** $w = 340y_1 + 2400y_2 + 560y_3$, tout en offrant pour chaque fruit au moins autant que ce que le producteur gagnerait seul ($y_1 + 2y_2 + y_3 \ge 1100$, etc.).
- **Sens économique de $y_i^*$ (*prix dual* ou *shadow price*)** : $y_i^*$ mesure le **gain marginal de profit** obtenu si l’on disposait d’**une unité supplémentaire** de la ressource $i$.
  - Si une ressource $i$ n’est pas saturée ($s_i > 0$), une unité de plus ne sert à rien $\implies$ son prix dual vaut **$y_i^* = 0$** !

:::source Support officiel · Cours RO_05_dualite (Diapos 13 & 20)
- assets/ro/cours/ro05-p13-theoremes.webp | Diapo 13 : Théorèmes de dualité faible et forte
- assets/ro/cours/ro05-p20-economie.webp | Diapo 20 : Interprétation économique : programme d’allocation (Primal) vs tarification (Dual)
:::`,
    },
    {
      id: 'ch4-ecarts-complementaires',
      title: 'Théorème des écarts complémentaires & résolution par le dual',
      content: String.raw`## L’essentiel

:::definition Théorème des écarts complémentaires
Soient $X = (x_1, \dots, x_n)$ une solution réalisable du primal (avec variables d’écart/excédent $s_1, \dots, s_m$) et $Y = (y_1, \dots, y_m)$ une solution réalisable du dual (avec variables d’écart/excédent $e_1, \dots, e_n$).

$X$ et $Y$ sont **simultanément optimales** si et seulement si :
$$s_i \cdot y_i = 0 \quad (\forall i = 1, \dots, m) \qquad \text{et} \qquad e_j \cdot x_j = 0 \quad (\forall j = 1, \dots, n)$$
:::

Ce théorème a **deux applications majeures à l’examen** :
1. **Vérifier si une solution candidate $\tilde{X}$ est optimale** (sans lancer le Simplexe !) : comme dans **TD4 Ex. 3** :
   - Vérifier d’abord que $\tilde{X}$ est **réalisable** dans $(P)$ et calculer les écarts $s_i$.
   - Utiliser $s_i > 0 \implies y_i = 0$ et $x_j > 0 \implies e_j = 0$ pour obtenir un petit système linéaire en $y_i$.
   - Si ce système donne une solution $Y$ **réalisable pour $(D)$** (en particulier $y_i \ge 0$ et toutes les contraintes de $(D)$ vérifiées), alors $\tilde{X}$ est **optimale** (et $Z(\tilde{X}) = w(Y)$). Sinon (contradiction ou $y_i < 0$), $\tilde{X}$ **n’est pas optimale**.
2. **Résoudre un PL à beaucoup de contraintes $\ge$ en résolvant son Dual plus simple** : comme dans **Cours RO_05 (Diapos 24–26)** et **TD4 Ex. 4** !

## Exemple du cours : résoudre $\min$ à 3 contraintes $\ge$ via son Dual (RO_05, Diapos 24–26)

Soit le primal $(P)$ à 3 contraintes $\ge$ (qui exigerait 3 variables artificielles au Grand $M$ !) :
$$\min Z = 2x_1 + 3x_2 \quad \text{s.c.} \quad \begin{cases} 5x_1 + 10x_2 \ge 90 \\ 4x_1 + 3x_2 \ge 48 \\ x_1 \ge 3 \\ x_1, x_2 \ge 0 \end{cases}$$

Son **Dual $(D)$** n’a que **2 contraintes de type $\le$** : un Simplexe ordinaire sans Grand $M$ suffit !
$$\max w = 90y_1 + 48y_2 + 3y_3 \quad \text{s.c.} \quad \begin{cases} 5y_1 + 4y_2 + y_3 + e_1 = 2 \\ 10y_1 + 3y_2 + e_2 = 3 \\ y_1, y_2, y_3, e_1, e_2 \ge 0 \end{cases}$$

### Tableau final du Simplexe sur le Dual $(D)$

:::simplex Tableau optimal du Dual (Cours RO_05 Diapo 25)
| Base | $y_1$ | $y_2$ | $y_3$ | $e_1$ | $e_2$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|---:|
| $y_2$ | $0$ | $1$ | $2/5$ | $2/5$ | $-1/5$ | [ok]$1/5$ |
| $y_1$ | $1$ | $0$ | $-3/25$ | $-3/25$ | $1/25$ | [ok]$6/25$ |
| [obj]$-w$ | $0$ | $0$ | $-27/5$ | $-42/5$ | $-24/5$ | [opt]$-31{,}2$ |

**Astuce magique du tableau final** : regardez les valeurs absolues sous les variables d’écart $e_1, e_2$ et la variable $y_3$ dans la ligne $-w$ : $42/5 = x_1^*$, $24/5 = x_2^*$, $27/5 = s_3^*$ !!
:::

### Déduction formelle par les écarts complémentaires
- $y_1^* = \frac{6}{25} > 0 \implies s_1 = 0$, $y_2^* = \frac{1}{5} > 0 \implies s_2 = 0$, $y_3^* = 0 \implies s_3 \ge 0$.
- On résout simplement le système $2 \times 2$ saturé :
  $$\begin{cases} 5x_1 + 10x_2 = 90 \\ 4x_1 + 3x_2 = 48 \end{cases} \implies x_1^* = \frac{42}{5} = 8{,}4, \quad x_2^* = \frac{24}{5} = 4{,}8, \quad s_3 = x_1^* - 3 = \frac{27}{5}$$
- **Vérification par dualité forte** : $Z^* = 2\left(\frac{42}{5}\right) + 3\left(\frac{24}{5}\right) = \frac{156}{5} = \mathbf{31{,}2} = w^*$ ✓ !

:::source Support officiel · Cours RO_05_dualite (Diapos 21 & 25)
- assets/ro/cours/ro05-p21-ecarts.webp | Diapo 21 : Énoncé du théorème des écarts complémentaires
- assets/ro/cours/ro05-p25-exo-dual.webp | Diapo 25 : Dernier tableau du Simplexe sur le Dual pour en déduire le Primal
:::`,
    }
  ]
});
