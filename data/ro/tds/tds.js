window.RO_TDS = [
  /* =========================================================================
     TD N°1 : Modélisation en Programmation Linéaire (Ch. 1)
     ========================================================================= */
  {
    id: 'td1',
    chapterId: 'ch1',
    title: 'TD N°1 · Modélisation en Programmation Linéaire',
    content: String.raw`## L’essentiel

Cette série officielle (FS Tétouan, SMI-S5) entraîne aux **5 grandes familles de modélisation linéaire** : transport, mix de production avec conversion d’unités, mélange/diète, planification multi-périodes avec stocks, et planification d’horaires cycliques.

:::source Énoncé officiel & Corrigé PDF · TD N°1
- assets/ro/tds/td1-enonce-p1.webp | Énoncé TD N°1 (p. 1) : Exercices 1, 2 et 3 (notez l’annotation « Attention aux unités » sur Ex. 2 !)
- assets/ro/tds/td1-enonce-p2.webp | Énoncé TD N°1 (p. 2) : Exercices 4 et 5
- assets/ro/tds/td1-corr-p1.webp | Corrigé officiel PDF (p. 1) : Exercices 1 et 2
- assets/ro/tds/td1-corr-p2.webp | Corrigé officiel PDF (p. 2) : Exercices 3 et 4
- assets/ro/tds/td1-corr-p3.webp | Corrigé officiel PDF (p. 3) : Suite Exercice 4 et Exercice 5
:::

## Exercice 1 : Problème de transport (Dépôts $D_1, D_2 \to$ Magasins $A, B, C$)

:::enonce Exercice 1 (Transport de conteneurs)
Trois magasins $A, B, C$ ont commandé **$200$ conteneurs chacun**. Le dépôt $D_1$ dispose de **$250$ conteneurs** et $D_2$ de **$450$ conteneurs**. Minimiser le coût total de transport sachant que les coûts unitaires sont : $D_1 \to (3{,}4;\; 2{,}2;\; 2{,}9)$ et $D_2 \to (3{,}4;\; 2{,}4;\; 2{,}5)$.
:::

:::correction Solution détaillée (Exercice 1)
- **Variables de décision** : $x_{ij} \ge 0$ = nombre de conteneurs expédiés du dépôt $i \in \{1, 2\}$ vers le magasin $j \in \{A, B, C\}$ (6 variables).
- **Fonction objectif** :
  $$\min \; Z = 3{,}4x_{1A} + 2{,}2x_{1B} + 2{,}9x_{1C} + 3{,}4x_{2A} + 2{,}4x_{2B} + 2{,}5x_{2C}$$
- **Contraintes d’offre (disponibilité des dépôts)** :
  $$x_{1A} + x_{1B} + x_{1C} \le 250 \qquad \text{et} \qquad x_{2A} + x_{2B} + x_{2C} \le 450$$
- **Contraintes de demande (commandes des magasins)** :
  $$x_{1A} + x_{2A} = 200, \qquad x_{1B} + x_{2B} = 200, \qquad x_{1C} + x_{2C} = 200$$
- **Non-négativité** : $x_{ij} \ge 0$ pour tous $i, j$. *(Note : offre totale $700 >$ demande totale $600$, donc les offres s’écrivent $\le$.)*
:::

## Exercice 2 : Production avec piège d’unités (Mois vs Année)

:::enonce Exercice 2 (Entreprise produits A et B)
Le marché absorbe au plus $7\,000$ unités de $A$ et $10\,000$ de $B$ **par mois**. La matière première disponible est de **$96\,000\text{ kg}$ par année**. Consommations : $7\text{ kg}$ par unité de $A$, $5\text{ kg}$ par unité de $B$. Profits unitaires : $3\text{ \$}$ pour $A$ et $2\text{ \$}$ pour $B$.
:::

:::correction Solution détaillée (Exercice 2)
- **Conversion d’unités indispensable** : $96\,000\text{ kg/an} \div 12 = \mathbf{8\,000\text{ kg/mois}}$.
- **Variables** : $x_A, x_B \ge 0$ = quantités mensuelles de $A$ et $B$ à fabriquer.
- **Modèle PL** :
$$\begin{aligned}
\max \; Z &= 3x_A + 2x_B \\
\text{s.c. } &\begin{cases}
x_A \le 7\,000, \quad x_B \le 10\,000 & \text{(Capacité du marché)} \\
7x_A + 5x_B \le 8\,000 & \text{(Matière première mensuelle)} \\
x_A, x_B \ge 0
\end{cases}
\end{aligned}$$
:::

## Exercice 3 : Problème de mélange (Diète animale)

:::enonce Exercice 3 (Calcaire, Maïs et Soja)
Composer $1\text{ kg}$ de nourriture (coût minimal) contenant entre $0{,}008$ et $0{,}012\text{ kg}$ de calcium, au moins $0{,}22\text{ kg}$ de protéines et au plus $0{,}05\text{ kg}$ de fibres :
- Calcaire ($0{,}1\text{ \$/kg}$) : $0{,}38$ calcium.
- Maïs ($0{,}2\text{ \$/kg}$) : $0{,}001$ calcium, $0{,}09$ protéines, $0{,}02$ fibres.
- Soja ($0{,}4\text{ \$/kg}$) : $0{,}002$ calcium, $0{,}50$ protéines, $0{,}08$ fibres.
:::

:::correction Solution détaillée (Exercice 3)
Soient $x_C, x_M, x_S \ge 0$ les masses (en kg) de calcaire, maïs et soja dans $1\text{ kg}$ de mélange :
$$\begin{aligned}
\min \; Z &= 0{,}1 x_C + 0{,}2 x_M + 0{,}4 x_S \\
\text{s.c. } &\begin{cases}
x_C + x_M + x_S = 1 & \text{(Total = 1 kg)} \\
0{,}008 \le 0{,}38 x_C + 0{,}001 x_M + 0{,}002 x_S \le 0{,}012 & \text{(Calcium : 2 contraintes)} \\
0{,}09 x_M + 0{,}50 x_S \ge 0{,}22 & \text{(Protéines)} \\
0{,}02 x_M + 0{,}08 x_S \le 0{,}05 & \text{(Fibres)} \\
x_C, x_M, x_S \ge 0
\end{cases}
\end{aligned}$$
:::

## Exercice 4 : Planification multi-périodes avec stock

:::enonce Exercice 4 (Production sur 3 mois)
Demandes : $D_1 = 200$, $D_2 = 150$, $D_3 = 400$. Coûts : $2000\text{ \$}$ en horaire normal (max $200$/mois), $3000\text{ \$}$ en heures supplémentaires (illimité), $500\text{ \$}$ par unité en stock à la fin de chaque mois. Stock initial $I_0 = 100$ (sans coût initial).
:::

:::correction Solution détaillée (Exercice 4)
Pour chaque mois $t \in \{1, 2, 3\}$, posons : $x_t$ = production normale, $y_t$ = heures sup., $I_t$ = stock en fin de mois $t$.
$$\begin{aligned}
\min \; Z &= 2000(x_1 + x_2 + x_3) + 3000(y_1 + y_2 + y_3) + 500(I_1 + I_2 + I_3) \\
\text{s.c. } &\begin{cases}
x_t \le 200 & \forall t \in \{1, 2, 3\} \\
100 + x_1 + y_1 - 200 = I_1 & \text{(Bilan mois 1)} \\
I_1 + x_2 + y_2 - 150 = I_2 & \text{(Bilan mois 2)} \\
I_2 + x_3 + y_3 - 400 = I_3 & \text{(Bilan mois 3)} \\
x_t, y_t, I_t \ge 0 & \forall t \in \{1, 2, 3\}
\end{cases}
\end{aligned}$$
:::

## Exercice 5 : Planification cyclique du personnel (5j travail / 2j repos)

:::enonce Exercice 5 (Horaires hebdomadaires)
Besoins journaliers (Lun à Dim) : $10, 12, 20, 17, 15, 12, 5$ *(le scan officiel indique 5 le dimanche ; la version texte du corrigé note 8)*. Chaque employé travaille 5 jours consécutifs puis se repose 2 jours. Minimiser le nombre total d’employés.
:::

:::correction Solution détaillée (Exercice 5)
Soit $x_j \ge 0$ ($j = 1, \dots, 7$) le nombre d’employés **commençant leur cycle le jour $j$** ($1=\text{Lun}, \dots, 7=\text{Dim}$). Un jour donné est couvert par tous les employés sauf ceux qui commencent les 2 jours suivants !
$$\begin{aligned}
\min \; Z &= x_1 + x_2 + x_3 + x_4 + x_5 + x_6 + x_7 \\
\text{s.c. } &\begin{cases}
x_1 + x_4 + x_5 + x_6 + x_7 \ge 10 & \text{(Lundi : repos : } x_2, x_3\text{)} \\
x_1 + x_2 + x_5 + x_6 + x_7 \ge 12 & \text{(Mardi)} \\
x_1 + x_2 + x_3 + x_6 + x_7 \ge 20 & \text{(Mercredi)} \\
x_1 + x_2 + x_3 + x_4 + x_7 \ge 17 & \text{(Jeudi)} \\
x_1 + x_2 + x_3 + x_4 + x_5 \ge 15 & \text{(Vendredi)} \\
x_2 + x_3 + x_4 + x_5 + x_6 \ge 12 & \text{(Samedi)} \\
x_3 + x_4 + x_5 + x_6 + x_7 \ge 5 & \text{(Dimanche : ou 8 selon version)} \\
x_1, \dots, x_7 \ge 0 \;\; (\text{et } \in \mathbb{Z}_+ \text{ en PLNE})
\end{cases}
\end{aligned}$$
:::`,
  },

  /* =========================================================================
     TD N°2 : Résolution Graphique & Forme Standard (Ch. 2)
     ========================================================================= */
  {
    id: 'td2',
    chapterId: 'ch2',
    title: 'TD N°2 · Résolution Graphique & Forme Standard',
    content: String.raw`## L’essentiel

Ce TD vérifie deux compétences clés du chapitre 2 :
- **Partie A** : résoudre graphiquement 4 programmes linéaires illustrant un optimum fini sur région non bornée (A.1 et A.3), un optimum non borné (A.2) et un problème infaisable (A.4).
- **Partie B** : mettre 4 programmes linéaires sous **forme standard** (contraintes $\le, \ge, =$, seconds membres négatifs, variables $\le 0$ et variables libres).

:::source Énoncé officiel & Corrigé PDF · TD N°2
- assets/ro/tds/td2-enonce-p1.webp | Énoncé officiel TD N°2 (scan complet Parties A & B)
- assets/ro/tds/td2-corr-p1.webp | Corrigé officiel PDF (p. 1) : Partie A.1 (résolution graphique)
- assets/ro/tds/td2-corr-p3.webp | Corrigé officiel PDF (p. 3) : Partie A.3 et A.4
- assets/ro/tds/td2-corr-p4.webp | Corrigé officiel PDF (p. 4) : Partie B (4 formes standards)
:::

## Partie A : Résolution graphique des 4 PL

### A.1 & A.2 : Même région non bornée ($3x_1+x_2 \ge 3,\; 4x_1+3x_2 \ge 6,\; x_1+2x_2 \ge 3$), objectifs $\max$ vs $\min$

En multipliant chaque contrainte $\le$ négative par $-1$, on obtient $3x_1+x_2 \ge 3$, $4x_1+3x_2 \ge 6$, $x_1+2x_2 \ge 3$ ($x_1, x_2 \ge 0$). La région est **non bornée** vers le haut-droite :

:::ro-visual TD2 Partie A.1 · max Z = −2x₁ − x₂ (Région non bornée mais maximum fini !)
{
  "type": "lp2d",
  "title": "TD2 A.1 : max Z = −2x₁ − x₂ (Optimum fini en (0.6, 1.2) · Z* = −2.4)",
  "xMax": 5,
  "yMax": 5,
  "unbounded": true,
  "constraints": [
    { "a": 3, "b": 1, "rhs": 3, "op": ">=", "label": "3x₁+x₂=3", "labelT": 0.25, "labelDx": -28 },
    { "a": 4, "b": 3, "rhs": 6, "op": ">=", "label": "4x₁+3x₂=6", "labelT": 0.55, "labelDx": 34 },
    { "a": 1, "b": 2, "rhs": 3, "op": ">=", "label": "x₁+2x₂=3", "labelT": 0.72, "labelDy": -10 }
  ],
  "objective": { "c1": -2, "c2": -1, "sense": "max", "zOpt": -2.4, "zMin": -8, "zMax": -1, "label": "−2x₁ − x₂" },
  "vertices": [
    { "x": 0, "y": 3, "label": "(0,3) Z=−3", "dx": 8, "dy": -6 },
    { "x": 0.6, "y": 1.2, "label": "Optimum (0.6, 1.2) · Z*=−2.4", "optimal": true, "dx": 10, "dy": -8 },
    { "x": 3, "y": 0, "label": "(3,0) Z=−6", "dx": 6, "dy": -10 }
  ],
  "note": "En A.1 (max −2x₁−x₂), on s'approche le plus possible de l'origine ⇒ Z* = −2.4 en (0.6, 1.2). En A.2 (min −2x₁−x₂), on part à l'infini ⇒ solution NON BORNÉE !"
}
:::

### A.3 : Minimisation $\min Z = 3x_1 + 2x_2$ et A.4 : Problème infaisable

:::ro-visual TD2 Partie A.3 · min Z = 3x₁ + 2x₂ (Optimum en (1, 5) · Z* = 13)
{
  "type": "lp2d",
  "title": "TD2 A.3 : min Z = 3x₁ + 2x₂ s.c. 5x₁+x₂ ≥ 10, x₁+x₂ ≥ 6, x₁+4x₂ ≥ 12",
  "xMax": 13,
  "yMax": 12,
  "unbounded": true,
  "constraints": [
    { "a": 5, "b": 1, "rhs": 10, "op": ">=", "label": "5x₁+x₂=10", "labelT": 0.22, "labelDx": 36 },
    { "a": 1, "b": 1, "rhs": 6, "op": ">=", "label": "x₁+x₂=6", "labelT": 0.48, "labelDx": 28 },
    { "a": 1, "b": 4, "rhs": 12, "op": ">=", "label": "x₁+4x₂=12", "labelT": 0.72, "labelDy": -10 }
  ],
  "objective": { "c1": 3, "c2": 2, "sense": "min", "zOpt": 13, "zMin": 8, "zMax": 36, "label": "3x₁ + 2x₂" },
  "vertices": [
    { "x": 0, "y": 10, "label": "(0,10) Z=20", "dx": 8, "dy": -6 },
    { "x": 1, "y": 5, "label": "Optimum (1,5) · Z*=13", "optimal": true, "dx": 10, "dy": -8 },
    { "x": 4, "y": 2, "label": "(4,2) Z=16", "dx": 10, "dy": -6 },
    { "x": 12, "y": 0, "label": "(12,0) Z=36", "dx": -60, "dy": -12 }
  ],
  "note": "Test des 4 sommets extrêmes : Z(0,10)=20, Z(1,5)=13 (minimum !), Z(4,2)=16, Z(12,0)=36."
}
:::

:::correction Bilan complet Partie A (A.1 à A.4)
- **A.1** : Sommets $(0,3)\to -3$, $(3,0)\to -6$, $(0{,}6,\; 1{,}2)\to \mathbf{-2{,}4}$ (intersection de $3x_1+x_2=3$ et $4x_1+3x_2=6$). Maximum : **$x_1^* = 0{,}6,\; x_2^* = 1{,}2,\; Z^* = -2{,}4$**.
- **A.2** : Même région ouverte, mais on **minimise** $-2x_1 - x_2$ : quand $x_1, x_2 \to +\infty$, $Z \to -\infty \implies$ **solution non bornée**.
- **A.3** : Minimum au sommet $(1, 5)$ (intersection de $5x_1+x_2=10$ et $x_1+x_2=6$) $\implies$ **$Z_{\min} = 3(1)+2(5) = 13$**.
- **A.4** : Contraintes $-2x_1 + 3x_2 \le 9$ ($\iff x_2 \le 3 + \frac{2}{3}x_1$) et $3x_1 - 2x_2 \le -20$ ($\iff x_2 \ge 10 + \frac{3}{2}x_1$). Pour tout $x_1 \ge 0$, $10 + 1{,}5x_1 > 3 + 0{,}67x_1$ : les deux demi-plans ne se coupent jamais $\implies$ **problème infaisable** ($\emptyset$) ! *(Et avec la version tapée $3x_1+2x_2 \le -20$ du corrigé, la contradiction avec $x_1, x_2 \ge 0$ est encore plus directe.)*
:::

## Partie B : Mise sous forme standard (4 programmes)

:::correction Solutions rigoureuses de la Partie B
1. **B.1** (3 contraintes $\le$, $b_i > 0$) : ajout de 3 variables d’écart $e_1, e_2, e_3 \ge 0$ :
   $$2x_1+3x_2+e_1=8, \quad 2x_2+5x_3+e_2=10, \quad 3x_1+2x_2+4x_3+e_3=15$$
2. **B.2** ($\min$, 2 contraintes $\ge$) : $\max Z' = -x_1 - x_2$ (ou $-MV_1 - MV_2$ au Grand $M$) avec excédents $-e_1, -e_2$ et artificielles $+V_1, +V_2$ :
   $$2x_1+4x_2 - e_1 + V_1 = 4, \quad x_1+7x_2 - e_2 + V_2 = 7, \quad x_i, e_i, V_i \ge 0$$
3. **B.3** ($x_1$ sans restriction de signe, 2 égalités) : poser $x_1 = x_1^+ - x_1^-$ ($x_1^+, x_1^- \ge 0$) et ajouter $V_1, V_2 \ge 0$ :
   $$\max Z = 3x_1^+ - 3x_1^- + 2x_2 + x_3 \quad \text{s.c.} \quad \begin{cases} 2x_1^+ - 2x_1^- + 5x_2 + x_3 + V_1 = 12 \\ 3x_1^+ - 3x_1^- + 4x_2 + V_2 = 11 \end{cases}$$
4. **B.4** ($x_2 \le 0$, $x_3 \in \mathbb{R}$, et second membre négatif $-8$) :
   - Poser $x_2 = -x_2'$ ($x_2' \ge 0$) et $x_3 = x_3^+ - x_3^-$ ($x_3^+, x_3^- \ge 0$).
   - Multiplier la 2e contrainte ($x_1 - x_2 \ge -8$) par $-1$ pour rendre le second membre positif : $-x_1 + x_2 \le 8 \implies -x_1 - x_2' + e_2 = 8$.
   - **Attention au signe de $-x_3$ dans la 1re contrainte** : $-(x_3^+ - x_3^-) = \mathbf{-x_3^+ + x_3^-}$ *(petite coquille de signe sur $+x_3^-$ dans le corrigé PDF p. 4, corrigée ici !)* :
   $$\begin{cases} x_1 - 2x_2' - x_3^+ + x_3^- - e_1 + V_1 = 6 \\ -x_1 - x_2' + e_2 = 8 \\ 2x_1 - x_2' + x_3^+ - x_3^- + V_2 = 9 \end{cases}$$
:::`,
  },

  /* =========================================================================
     TD N°3 : Algorithme du Simplexe & Grand M (Ch. 3)
     ========================================================================= */
  {
    id: 'td3',
    chapterId: 'ch3',
    title: 'TD N°3 · Algorithme du Simplexe & Méthode du Grand M',
    content: String.raw`## L’essentiel

Cette série fondamentale couvre **tous les types de tableaux du Simplexe susceptibles de tomber à l’examen** :
- **Exercice 1** : Simplexe standard à 3 variables ($\max$, 2 itérations, $Z^* = 15$).
- **Exercice 2** : Minimisation convertie en $\max Z' = -Z$ (2 itérations, $Z^* = -33/5$).
- **Exercice 3** : Détection d’une **infinité de solutions optimales** directement dans le tableau ($Z^* = 18$).
- **Exercice 4** : **Méthode du Grand $M$** avec les 3 types de contraintes ($\le$, $\ge$, $=$) et minimisation ($Z^* = 25$).

:::source Énoncé officiel & Extraits clés du Corrigé PDF · TD N°3
- assets/ro/tds/td3-enonce-p1.webp | Énoncé officiel TD N°3 (Exercices 1 à 4)
- assets/ro/tds/td3-corr-p3.webp | Corrigé PDF (p. 3) : Exercice 1 : tableau final (Z* = 15)
- assets/ro/tds/td3-corr-p6.webp | Corrigé PDF (p. 6) : Exercice 2 : tableau final (Z* = −33/5)
- assets/ro/tds/td3-corr-p8.webp | Corrigé PDF (p. 8) : Exercice 3 : infinité de solutions optimales
- assets/ro/tds/td3-corr-p9.webp | Corrigé PDF (p. 9) : Exercice 4 : initialisation Grand M
- assets/ro/tds/td3-corr-p11.webp | Corrigé PDF (p. 11) : Exercice 4 : tableau final Grand M (Z* = 25)
:::

## Exercice 1 : Simplexe standard à 3 variables ($\max Z = 2x_1 - x_2 + 2x_3$)

:::enonce Exercice 1
$$\max Z = 2x_1 - x_2 + 2x_3 \quad \text{s.c.} \quad 2x_1 + x_2 \le 10, \quad x_1 + 2x_2 - 2x_3 \le 20, \quad x_2 + 2x_3 \le 5, \quad x_i \ge 0$$
:::

:::correction Résolution complète par tableaux (Exercice 1)
On ajoute $e_1, e_2, e_3 \ge 0$. **Itération 1** : $x_1$ et $x_3$ ont tous deux $+2$ dans $-Z$ ; on choisit $x_1$ entrante. Ratios : $10/2 = \mathbf{5}$ (min), $20/1 = 20$, $e_3$ ignorée ($0$). Donc $e_1$ sort (pivot $= 2$).

:::simplex Exercice 1 · Tableau initial (Itération 1 : $x_1$ entre, $e_1$ sort)
| Base | [enter]$x_1$ | $x_2$ | $x_3$ | $e_1$ | $e_2$ | $e_3$ | [rhs]$C$ | [ratio]Ratio |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [leave]$e_1$ | [pivot]$2$ | $1$ | $0$ | $1$ | $0$ | $0$ | $10$ | [min]$5$ |
| $e_2$ | $1$ | $2$ | $-2$ | $0$ | $1$ | $0$ | $20$ | $20$ |
| $e_3$ | $0$ | $1$ | $2$ | $0$ | $0$ | $1$ | $5$ | · |
| [obj]$-Z$ | $2$ | $-1$ | $2$ | $0$ | $0$ | $0$ | $0$ | · |
:::

Après pivotage sur $2$, la ligne $-Z$ vaut $[0, -2, \mathbf{2}, -1, 0, 0 \mid -10]$. **Itération 2** : $x_3$ entre ($+2$), seule la ligne $e_3$ a un coeff. $> 0$ ($2$) $\implies e_3$ sort (pivot $= 2$, ratio $= 5/2$).

:::simplex Exercice 1 · Tableau optimal final (après Itération 2)
| Base | $x_1$ | $x_2$ | $x_3$ | $e_1$ | $e_2$ | $e_3$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|---:|---:|
| $x_1$ | $1$ | $1/2$ | $0$ | $1/2$ | $0$ | $0$ | [ok]$5$ |
| $e_2$ | $0$ | $5/2$ | $0$ | $-1/2$ | $1$ | $1$ | $20$ |
| $x_3$ | $0$ | $1/2$ | $1$ | $0$ | $0$ | $1/2$ | [ok]$5/2$ |
| [obj]$-Z$ | $0$ | $-3$ | $0$ | $-1$ | $0$ | $-1$ | [opt]$-15$ |

**Solution optimale unique** : $(x_1^*, x_2^*, x_3^*) = (5,\; 0,\; \frac{5}{2})$, $Z^* = 2(5) - 0 + 2(\frac{5}{2}) = \mathbf{15}$.
:::
:::

## Exercice 2 : Minimisation ($\min Z = x_1 - 3x_2$)

:::enonce Exercice 2
$$\min Z = x_1 - 3x_2 \quad \text{s.c.} \quad 3x_1 - 2x_2 \le 7, \quad -x_1 + 4x_2 \le 9, \quad -2x_1 + 3x_2 \le 6, \quad x_1, x_2 \ge 0$$
:::

:::correction Résolution résumée & tableau optimal (Exercice 2)
On transforme en **$\max Z' = -Z = -x_1 + 3x_2$** :
- **Itération 1** : $x_2$ entre ($+3$), ratios : $e_1$ ignorée ($-2 < 0$), $e_2 : 9/4 = 2{,}25$, $e_3 : 6/3 = \mathbf{2}$ (min) $\implies e_3$ sort (pivot $= 3$).
- **Itération 2** : dans la nouvelle ligne $-Z'$, $x_1$ a un coefficient $+1 > 0 \implies x_1$ entre. Ratios : $e_1 : 11/(5/3) = 33/5$, $e_2 : 1/(5/3) = \mathbf{3/5}$ (min) $\implies e_2$ sort (pivot $= 5/3$).

:::simplex Exercice 2 · Tableau optimal final
| Base | $x_1$ | $x_2$ | $e_1$ | $e_2$ | $e_3$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|---:|
| $e_1$ | $0$ | $0$ | $1$ | $-1$ | $2$ | $10$ |
| $x_1$ | $1$ | $0$ | $0$ | $3/5$ | $-4/5$ | [ok]$3/5$ |
| $x_2$ | $0$ | $1$ | $0$ | $2/5$ | $-1/5$ | [ok]$12/5$ |
| [obj]$-Z'$ | $0$ | $0$ | $0$ | $-3/5$ | $-1/5$ | [opt]$-33/5$ |

On lit $Z'^* = \frac{33}{5}$, donc **$Z^* = -Z'^* = -\frac{33}{5}$** atteint en $(x_1^*, x_2^*) = (\frac{3}{5},\; \frac{12}{5})$.
:::
:::

## Exercice 3 : Détection d’une infinité de solutions optimales

:::enonce Exercice 3
$$\max Z = 4x_1 + 2x_2 \quad \text{s.c.} \quad 2x_1 + x_2 \le 9, \quad x_1 + 2x_2 \le 9, \quad x_1, x_2 \ge 0$$
:::

:::correction Résolution en 1 itération & diagnostic (Exercice 3)
$x_1$ entre ($+4$), $e_1$ sort (ratio $9/2 < 9$, pivot $= 2$) :

:::simplex Exercice 3 · Tableau optimal final (infinité de solutions !)
| Base | $x_1$ | $x_2$ | $e_1$ | $e_2$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|
| $x_1$ | $1$ | $1/2$ | $1/2$ | $0$ | [ok]$9/2$ |
| $e_2$ | $0$ | $3/2$ | $-1/2$ | $1$ | $9/2$ |
| [obj]$-Z$ | $0$ | [upd]$0$ | $-2$ | $0$ | [opt]$-18$ |

Tous les coefficients de $-Z$ sont $\le 0$, mais la **variable hors base $x_2$ a un coefficient égal à $0$** dans la ligne $-Z$ : il existe donc une **infinité de solutions optimales** (tout le segment reliant $(9/2, 0)$ à $(3, 3)$, tous donnant $Z^* = 18$) !
:::
:::

## Exercice 4 : Méthode du Grand $M$ ($\le$, $\ge$ et $=$ combinées)

:::enonce Exercice 4
$$\min Z = 2x_1 + 3x_2 \quad \text{s.c.} \quad 0{,}5x_1 + 0{,}25x_2 \le 4, \quad x_1 + 3x_2 \ge 20, \quad x_1 + x_2 = 10, \quad x_1, x_2 \ge 0$$
:::

:::correction Résolution complète au Grand M (Exercice 4)
1. **Forme standard pénalisée** : $\max Z' = -2x_1 - 3x_2 - M V_1 - M V_2$ sous :
   $$\frac{1}{2}x_1 + \frac{1}{4}x_2 + e_1 = 4, \qquad x_1 + 3x_2 - e_2 + V_1 = 20, \qquad x_1 + x_2 + V_2 = 10$$
2. **Mise en forme canonique initiale** : on ajoute $M \cdot L_2 + M \cdot L_3$ à la ligne $-Z'$ pour annuler les $-M$ sous $V_1$ et $V_2$ :
   - Nouvelle ligne $-Z'$ : $[-2+2M,\; \mathbf{-3+4M},\; 0,\; -M,\; 0,\; 0 \mid 30M]$.
3. **Itération 1** : $x_2$ entre ($4M-3$), ratios : $e_1 \to 16$, $V_1 \to 20/3 \approx \mathbf{6{,}67}$ (min), $V_2 \to 10 \implies V_1$ sort (pivot $= 3$).
4. **Itération 2** : $x_1$ entre ($\frac{2}{3}M - 1$), ratios : $e_1 \to 28/5 = 5{,}6$, $x_2 \to 20$, $V_2 \to \mathbf{5}$ (min) $\implies V_2$ sort (pivot $= 2/3$).

:::simplex Exercice 4 · Tableau optimal final (Grand M)
| Base | $x_1$ | $x_2$ | $e_1$ | $e_2$ | $V_1$ | $V_2$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|---:|---:|
| $e_1$ | $0$ | $0$ | $1$ | $-1/8$ | $1/8$ | $-5/8$ | $1/4$ |
| $x_2$ | $0$ | $1$ | $0$ | $-1/2$ | $1/2$ | $-1/2$ | [ok]$5$ |
| $x_1$ | $1$ | $0$ | $0$ | $1/2$ | $-1/2$ | $3/2$ | [ok]$5$ |
| [obj]$-Z'$ | $0$ | $0$ | $0$ | $-1/2$ | $\frac{1}{2}-M$ | $\frac{3}{2}-M$ | [opt]$25$ |

Toutes les variables artificielles sont sorties ($V_1 = V_2 = 0$) et tous les coûts de $-Z'$ sont $\le 0$ (car $M \gg 0$). On lit $-Z' = 25 \implies Z'^* = -25 \implies$ **$Z^* = -Z'^* = 25$** en **$(x_1^*, x_2^*) = (5, 5)$** (vérification : $2(5) + 3(5) = 25$ ✓).
:::
:::`,
  },

  /* =========================================================================
     TD N°4 : Dualité & Écarts Complémentaires (Ch. 4)
     ========================================================================= */
  {
    id: 'td4',
    chapterId: 'ch4',
    title: 'TD N°4 · Dualité & Théorème des Écarts Complémentaires',
    content: String.raw`## L’essentiel

Cette série maîtrise les **4 compétences clés de la dualité** :
1. Reconnaître un couple Primal/Dual dans un problème économique (Ex. 1).
2. Déduire la solution optimale du dual depuis celle du primal via les écarts complémentaires (Ex. 2).
3. Prouver ou réfuter l’optimalité d’une solution candidate sans Simplexe (Ex. 3).
4. Résoudre un problème $\min$ à contraintes $\ge$ en appliquant le Simplexe sur son **Dual** (Ex. 4).

:::source Énoncé officiel & Extraits clés du Corrigé PDF · TD N°4
- assets/ro/tds/td4-enonce-p1.webp | Énoncé TD N°4 (p. 1) : Exercice 1 (Armement P1 & P2)
- assets/ro/tds/td4-enonce-p2.webp | Énoncé TD N°4 (p. 2) : Exercices 2, 3 et 4
- assets/ro/tds/td4-corr-p2.webp | Corrigé PDF (p. 2) : Exercice 2 (Écarts complémentaires)
- assets/ro/tds/td4-corr-p4.webp | Corrigé PDF (p. 4) : Exercice 3 (Validation de x̃ = (26/9, 7/9))
- assets/ro/tds/td4-corr-p6.webp | Corrigé PDF (p. 6) : Exercice 4 (Tableau optimal du Dual)
:::

## Exercice 1 : Dualité économique (Achat de lots vs Tarification fabricant)

:::enonce Exercice 1
Un pays veut acquérir au moins $100\,000$ fusils, $200\,000$ grenades, $100$ chars, $400$ mitrailleuses et $400$ bazookas via 3 lots fractionnables coûtant $10, 12, 15\text{ M\$}$. Modéliser le coût minimal du pays ($P_1$) puis le profit maximal d’un fabricant fixant les prix unitaires $y_1, \dots, y_5$ ($P_2$).
:::

:::correction Solution (Exercice 1)
- **Primal $(P_1)$** ($x_1, x_2, x_3 \ge 0$ = fractions des lots 1, 2, 3) :
  $$\min Z = 10x_1 + 12x_2 + 15x_3 \quad \text{s.c.} \quad \begin{cases} 500x_1 + 300x_2 + 800x_3 \ge 100\,000 \\ 1000x_1 + 2000x_2 + 1500x_3 \ge 200\,000 \\ 10x_1 + 20x_2 + 15x_3 \ge 100 \\ 100x_1 + 80x_2 + 150x_3 \ge 400 \\ 80x_1 + 120x_2 + 200x_3 \ge 400 \end{cases}$$
- **Dual $(P_2)$** ($y_1, \dots, y_5 \ge 0$ = prix unitaires proposés par le fabricant pour chaque équipement) :
  $$\max w = 100\,000y_1 + 200\,000y_2 + 100y_3 + 400y_4 + 400y_5$$
  sous $500y_1 + 1000y_2 + 10y_3 + 100y_4 + 80y_5 \le 10$ (lot 1), $300y_1 + 2000y_2 + 20y_3 + 80y_4 + 120y_5 \le 12$ (lot 2) et $800y_1 + 1500y_2 + 15y_3 + 150y_4 + 200y_5 \le 15$ (lot 3).
- **Conclusion** : **$P_2$ est exactement le programme dual de $P_1$**.
:::

## Exercice 2 : Déduire la solution du Dual par les écarts complémentaires

:::enonce Exercice 2
Soit $(P) : \min Z = 2x_1 + 3x_2$ s.c. $4x_1+x_2 \ge 5,\; 3x_1+2x_2 \ge 6,\; x_1+2x_2 \ge 3$ ($x_1, x_2 \ge 0$), d’optimum connu $x_1^* = \frac{3}{2},\; x_2^* = \frac{3}{4},\; Z^* = \frac{21}{4}$. Écrire $(D)$ et trouver sa solution optimale.
:::

:::correction Solution détaillée (Exercice 2)
1. **Dual $(D)$** : $\max w = 5y_1 + 6y_2 + 3y_3$ s.c. $4y_1 + 3y_2 + y_3 \le 2$ et $y_1 + 2y_2 + 2y_3 \le 3$ ($y_i \ge 0$).
2. **Calcul des excédents du primal** en $(\frac{3}{2}, \frac{3}{4})$ :
   - $s_1 = 4(\frac{3}{2}) + \frac{3}{4} - 5 = \frac{7}{4} > 0 \implies \mathbf{y_1^* = 0}$ (par $s_1 y_1 = 0$).
   - $s_2 = 3(\frac{3}{2}) + 2(\frac{3}{4}) - 6 = 0$, $s_3 = \frac{3}{2} + 2(\frac{3}{4}) - 3 = 0$.
3. Comme $x_1^* > 0$ et $x_2^* > 0$, on a **$e_1 = e_2 = 0$** (les 2 contraintes du dual sont saturées) :
   $$\begin{cases} 3y_2 + y_3 = 2 \\ 2y_2 + 2y_3 = 3 \end{cases} \implies \mathbf{y_2^* = \frac{1}{4}, \quad y_3^* = \frac{5}{4}}$$
4. **Vérification** : $w^* = 5(0) + 6(\frac{1}{4}) + 3(\frac{5}{4}) = \mathbf{\frac{21}{4}} = Z^*$ ✓ !
:::

## Exercice 3 : Tester l’optimalité de deux candidats sans Simplexe

:::enonce Exercice 3
Soit $\min Z = 2x_1 + 3x_2$ s.c. $2x_1+x_2 \ge 3,\; 2x_1-x_2 \ge 5,\; x_1+4x_2 \ge 6$ ($x_1, x_2 \ge 0$). Tester si $\tilde{X}^{(1)} = (3, 1)$ puis $\tilde{X}^{(2)} = (\frac{26}{9}, \frac{7}{9})$ sont réalisables et optimales.
:::

:::correction Solution détaillée (Exercice 3)
Dual $(D)$ : $\max w = 3y_1 + 5y_2 + 6y_3$ s.c. $2y_1 + 2y_2 + y_3 \le 2$ et $y_1 - y_2 + 4y_3 \le 3$ ($y_i \ge 0$).

- **Candidat 1 : $\tilde{X}^{(1)} = (3, 1)$** :
  - Réalisable ? $2(3)+1=7 \ge 3$ ($s_1=4$), $2(3)-1=5 \ge 5$ ($s_2=0$), $3+4(1)=7 \ge 6$ ($s_3=1$) $\implies$ **Oui, réalisable**.
  - Écarts complémentaires : $s_1 > 0, s_3 > 0 \implies y_1 = y_3 = 0$ ; $x_1, x_2 > 0 \implies e_1 = e_2 = 0$.
  - On injecte dans $(D)$ : $2y_2 = 2 \implies y_2 = 1$ MAIS $-y_2 = 3 \implies y_2 = -3 < 0$ (**contradiction !**).
  - Conclusion : **$\tilde{X}^{(1)} = (3, 1)$ n’est PAS optimale**.

- **Candidat 2 : $\tilde{X}^{(2)} = (\frac{26}{9}, \frac{7}{9})$** :
  - Réalisable ? $s_1 = \frac{32}{9} > 0$, $s_2 = 0$, $s_3 = 0 \implies$ **Oui, réalisable**.
  - Écarts complémentaires : $y_1 = 0$, $e_1 = e_2 = 0$, d’où le système :
    $$\begin{cases} 2y_2 + y_3 = 2 \\ -y_2 + 4y_3 = 3 \end{cases} \implies \mathbf{y_3 = \frac{8}{9} \ge 0, \quad y_2 = \frac{5}{9} \ge 0}$$
  - $Y = (0, \frac{5}{9}, \frac{8}{9})$ est réalisable pour $(D)$ et $Z = w = \mathbf{\frac{73}{9}} \implies$ **$\tilde{X}^{(2)}$ est OPTIMALE** !
:::

## Exercice 4 : Résoudre le Dual par Simplexe pour en déduire le Primal

:::enonce Exercice 4
Soit $(P) : \min Z = x_1 + x_2$ s.c. $2x_1+x_2 \ge 12,\; 5x_1+8x_2 \ge 74,\; x_1+6x_2 \ge 24$ ($x_1, x_2 \ge 0$). Écrire $(D)$, le résoudre par Simplexe, puis en déduire la solution optimale de $(P)$.
:::

:::correction Résolution du Dual par Simplexe & retour au Primal (Exercice 4)
**Dual $(D)$** : $\max w = 12y_1 + 74y_2 + 24y_3$ s.c. $2y_1 + 5y_2 + y_3 + e_1 = 1$ et $y_1 + 8y_2 + 6y_3 + e_2 = 1$.
- **Itération 1** : $y_2$ entre ($+74$), $e_2$ sort (ratio $1/8 < 1/5$, pivot $= 8$).
- **Itération 2** : $y_1$ entre ($+11/4$), $e_1$ sort (ratio $(3/8)/(11/8) = 3/11 < 1$, pivot $= 11/8$).

:::simplex Exercice 4 · Tableau optimal du Dual (D)
| Base | $y_1$ | $y_2$ | $y_3$ | $e_1$ | $e_2$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|---:|
| $y_1$ | $1$ | $0$ | $-2$ | $8/11$ | $-5/11$ | [ok]$3/11$ |
| $y_2$ | $0$ | $1$ | $1$ | $-1/11$ | $2/11$ | [ok]$1/11$ |
| [obj]$-w$ | $0$ | $0$ | $-26$ | $-2$ | $-8$ | [opt]$-10$ |

On lit $y^* = (\frac{3}{11}, \frac{1}{11}, 0)$ et $w^* = 10$ (et remarquez les valeurs absolues sous $e_1, e_2, y_3$ : **$x_1^* = 2,\; x_2^* = 8,\; s_3^* = 26$** !).
:::

**Vérification par écarts complémentaires** : $y_1 > 0, y_2 > 0 \implies s_1 = s_2 = 0$, donc :
$$\begin{cases} 2x_1 + x_2 = 12 \\ 5x_1 + 8x_2 = 74 \end{cases} \implies \mathbf{x_1^* = 2, \quad x_2^* = 8}, \qquad s_3 = 2 + 6(8) - 24 = \mathbf{26}, \qquad Z^* = 2 + 8 = \mathbf{10} = w^*$$
:::`,
  },

  /* =========================================================================
     TD N°1 GRAPHES : Vocabulaire, Relâchement & Dijkstra (Ch. 6)
     ========================================================================= */
  {
    id: 'td-graphes1',
    chapterId: 'ch6',
    title: 'TD N°1 Graphes · Vocabulaire, Relâchement & Dijkstra',
    content: String.raw`## L’essentiel

Cette série officielle porte sur les fondamentaux du Cours 1 de Théorie des Graphes :
- **Exercice 1** : analyse complète d’un graphe non orienté non connexe ($n=9, m=10$, degrés, lemme des poignées de main, cycles, composantes connexes).
- **Exercice 2** : maîtrise du **relâchement d’arc** (6 cas pièges incluant égalité, poids négatif et $\infty + 1$).
- **Exercice 3** : exécution complète de l’**algorithme de Dijkstra** depuis $S$ jusqu’à $T$, reconstruction par $\text{pred}$ et propriétés de l’arbre des plus courts chemins.

:::source Énoncé officiel & Corrigé PDF · TD N°1 Graphes
- assets/ro/tds/tdg1-enonce-p1.webp | Énoncé TD1 Graphes (p. 1) : Exercices 1 et 2
- assets/ro/tds/tdg1-enonce-p2.webp | Énoncé TD1 Graphes (p. 2) : Exercice 3 (Graphe Dijkstra)
- assets/ro/tds/tdg1-corr-p2.webp | Corrigé officiel PDF (p. 2) : Relâchement et tableau complet de Dijkstra
:::

## Exercice 1 : Vocabulaire des graphes

:::ro-visual Graphe G de l’Exercice 1 (2 composantes connexes : {a..g} et {h, i})
{
  "type": "graph",
  "title": "TD1 Graphes Ex. 1 · n = 9 sommets, m = 10 arêtes, non connexe",
  "directed": false,
  "width": 580,
  "height": 230,
  "nodes": [
    { "id": "a", "x": 65, "y": 95, "tone": "accent", "badge": "deg=2" },
    { "id": "b", "x": 165, "y": 42, "tone": "accent", "badge": "deg=3" },
    { "id": "c", "x": 165, "y": 148, "tone": "accent", "badge": "deg=3", "badgePos": "bottom" },
    { "id": "d", "x": 280, "y": 95, "tone": "accent", "badge": "deg=3" },
    { "id": "e", "x": 390, "y": 95, "tone": "accent", "badge": "deg=3" },
    { "id": "f", "x": 500, "y": 42, "tone": "accent", "badge": "deg=2" },
    { "id": "g", "x": 500, "y": 148, "tone": "accent", "badge": "deg=2", "badgePos": "bottom" },
    { "id": "h", "x": 120, "y": 202, "tone": "amber", "badge": "deg=1" },
    { "id": "i", "x": 240, "y": 202, "tone": "amber", "badge": "deg=1" }
  ],
  "edges": [
    { "from": "a", "to": "b" }, { "from": "a", "to": "c" }, { "from": "b", "to": "c" },
    { "from": "b", "to": "d" }, { "from": "c", "to": "d" }, { "from": "d", "to": "e" },
    { "from": "e", "to": "f" }, { "from": "e", "to": "g" }, { "from": "f", "to": "g" },
    { "from": "h", "to": "i" }
  ]
}
:::

:::correction Solution complète (Exercice 1)
- **a)** $n = 9$ sommets et $m = 10$ arêtes.
- **b)** Degrés : $a(2), b(3), c(3), d(3), e(3), f(2), g(2), h(1), i(1)$. Somme $= 2+3+3+3+3+2+2+1+1 = \mathbf{20 = 2m}$ ✓.
- **c)** Voisins de $d$ : **$\{b, c, e\}$**.
- **d)** Chemin de $a$ à $g$ : **$a - b - d - e - g$** (ou $a - c - d - e - g$), de **longueur $4$** *(le corrigé PDF comporte une coquille « $a-c-d-e-f$ » qui s’arrête à $f$ au lieu de $g$)*.
- **e)** Cycle passant par $e$ : **$e - f - g - e$** (longueur 3).
- **f)** **Non connexe** : 2 composantes connexes : **$\{a, b, c, d, e, f, g\}$** et **$\{h, i\}$**.
- **g)** **6 sommets de degré impair** ($b, c, d, e, h, i$). Ce nombre ne peut **jamais être impair** car $\sum \deg(v) = 2m$ est toujours pair (lemme des poignées de main).
:::

## Exercice 2 : Le relâchement d’arc (6 cas tests)

:::simplex Exercice 2 · Tableau corrigé du relâchement (mise à jour ssi $\text{dist}[u] + w < \text{dist}[v]$)
| $\text{dist}[u]$ | $w$ | $\text{dist}[v]$ avant | $\text{dist}[u] + w$ | Mise à jour ? | $\text{dist}[v]$ après |
|---:|---:|---:|---:|---|---:|
| $0$ | $5$ | $\infty$ | $5$ | [ok]Oui ($5 < \infty$) | [upd]$5$ |
| $4$ | $3$ | $6$ | $7$ | [rej]Non ($7 \not< 6$) | $6$ |
| $4$ | $3$ | $7$ | $7$ | [rej]Non ($7 \not< 7$, égalité !) | $7$ |
| $10$ | $-2$ | $9$ | $8$ | [ok]Oui ($8 < 9$) | [upd]$8$ |
| $\infty$ | $1$ | $5$ | $\infty$ | [rej]Non ($\infty + 1 = \infty$) | $5$ |
| $6$ | $0$ | $6$ | $6$ | [rej]Non ($6 \not< 6$) | $6$ |
:::

## Exercice 3 : Algorithme de Dijkstra (de $S$ à $T$)

:::ro-visual Arbre des plus courts chemins par Dijkstra · TD1 Graphes Ex. 3 (poids S → T = 15)
{
  "type": "graph",
  "title": "TD1 Graphes Ex. 3 · Dijkstra depuis S (arbre optimal en vert, dist[T] = 15)",
  "directed": false,
  "width": 600,
  "height": 240,
  "nodes": [
    { "id": "S", "x": 65, "y": 120, "tone": "source", "badge": "d=0 ✓" },
    { "id": "A", "x": 185, "y": 48, "tone": "done", "badge": "d=3 ✓" },
    { "id": "B", "x": 185, "y": 192, "tone": "done", "badge": "d=2 ✓", "badgePos": "bottom" },
    { "id": "C", "x": 330, "y": 48, "tone": "done", "badge": "d=8 ✓" },
    { "id": "D", "x": 330, "y": 192, "tone": "done", "badge": "d=10 ✓", "badgePos": "bottom" },
    { "id": "E", "x": 455, "y": 100, "tone": "done", "badge": "d=13 ✓" },
    { "id": "T", "x": 545, "y": 168, "tone": "target", "badge": "d=15 ✓" }
  ],
  "edges": [
    { "from": "S", "to": "A", "weight": 4, "state": "rejected" },
    { "from": "S", "to": "B", "weight": 2, "state": "path" },
    { "from": "A", "to": "B", "weight": 1, "state": "path" },
    { "from": "A", "to": "C", "weight": 5, "state": "path" },
    { "from": "B", "to": "D", "weight": 8, "state": "path" },
    { "from": "C", "to": "D", "weight": 2, "state": "rejected" },
    { "from": "C", "to": "E", "weight": 6, "state": "rejected" },
    { "from": "D", "to": "E", "weight": 3, "state": "path" },
    { "from": "D", "to": "T", "weight": 7, "state": "rejected" },
    { "from": "E", "to": "T", "weight": 2, "state": "path" }
  ],
  "note": "Remarquez que D atteint 10 aussi bien via B→D (2+8=10) que via C→D (8+2=10) : comme 10 n'est pas strictement < 10, pred[D] reste B !"
}
:::

:::correction Tableau d’exécution complet et réponses b, c, d (Exercice 3)
:::simplex Exercice 3 · Trace d’exécution de Dijkstra (source S)
| Étape | Traité | $S$ | $A$ | $B$ | $C$ | $D$ | $E$ | $T$ |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| $0$ | · | $0$ | $\infty$ | $\infty$ | $\infty$ | $\infty$ | $\infty$ | $\infty$ |
| $1$ | $S$ | [ok]$0\checkmark$ | [upd]$4$ | [upd]$2$ | $\infty$ | $\infty$ | $\infty$ | $\infty$ |
| $2$ | $B$ | $0\checkmark$ | [upd]$3$ | [ok]$2\checkmark$ | $\infty$ | [upd]$10$ | $\infty$ | $\infty$ |
| $3$ | $A$ | $0\checkmark$ | [ok]$3\checkmark$ | $2\checkmark$ | [upd]$8$ | $10$ | $\infty$ | $\infty$ |
| $4$ | $C$ | $0\checkmark$ | $3\checkmark$ | $2\checkmark$ | [ok]$8\checkmark$ | $10$ | [upd]$14$ | $\infty$ |
| $5$ | $D$ | $0\checkmark$ | $3\checkmark$ | $2\checkmark$ | $8\checkmark$ | [ok]$10\checkmark$ | [upd]$13$ | [upd]$17$ |
| $6$ | $E$ | $0\checkmark$ | $3\checkmark$ | $2\checkmark$ | $8\checkmark$ | $10\checkmark$ | [ok]$13\checkmark$ | [upd]$15$ |
| $7$ | $T$ | $0\checkmark$ | $3\checkmark$ | $2\checkmark$ | $8\checkmark$ | $10\checkmark$ | $13\checkmark$ | [opt]$15\checkmark$ |
:::

- **b) Plus court chemin de $S$ à $T$** : en remontant $\text{pred}$ ($T \leftarrow E \leftarrow D \leftarrow B \leftarrow S$) : **$S \to B \to D \to E \to T$**, de poids $2 + 8 + 3 + 2 = \mathbf{15}$.
- **c) Ordre de traitement** : $S(0), B(2), A(3), C(8), D(10), E(13), T(15)$. Les distances définitives forment une suite **croissante** (propriété fondamentale de Dijkstra avec poids $\ge 0$).
- **d) Arbre des plus courts chemins** : formé des **$6$ arêtes** $\{SB, BA, AC, BD, DE, ET\}$. Il y en a exactement **$n - 1 = 7 - 1 = 6$** car chaque sommet autre que la source $S$ possède exactement **un prédécesseur unique** $\text{pred}[v]$, ce qui forme un arbre couvrant les $7$ sommets !
:::`,
  },

  /* =========================================================================
     TD N°2 GRAPHES : Bellman-Ford & Kruskal (Ch. 7)
     ========================================================================= */
  {
    id: 'td-graphes2',
    chapterId: 'ch7',
    title: 'TD N°2 Graphes · Bellman-Ford & Algorithme de Kruskal',
    content: String.raw`## L’essentiel

Ce TD met en pratique les deux derniers grands algorithmes de graphes du module :
- **Exercice 1** : **Bellman-Ford** avec un arc de poids négatif ($A \to B$ de poids $-2$) et un ordre de relâchement défavorable imposé (illustrant pourquoi il faut bien $n - 1 = 4$ passes !).
- **Exercice 2** : **Algorithme de Kruskal** pour relier 7 sites ($A$ à $G$) au coût minimal parmi 11 liaisons possibles.

:::source Énoncé officiel & Corrigé PDF · TD N°2 Graphes
- assets/ro/tds/tdg2-enonce-p1.webp | Énoncé TD2 Graphes (p. 1) : Exercice 1 (Bellman-Ford)
- assets/ro/tds/tdg2-enonce-p2.webp | Énoncé TD2 Graphes (p. 2) : Exercice 2 (Kruskal)
- assets/ro/tds/tdg2-corr-p1.webp | Corrigé officiel PDF (p. 1) : Tableau des passes de Bellman-Ford
- assets/ro/tds/tdg2-corr-p3.webp | Corrigé officiel PDF (p. 3) : Tri des arêtes et tableau Kruskal
:::

## Exercice 1 : Bellman-Ford depuis $S$

:::enonce Exercice 1
Appliquer Bellman-Ford depuis $S$ au graphe orienté ci-dessous en relâchant à chaque passe les arcs dans l’ordre exact : $C \to D,\; B \to C,\; A \to C,\; A \to B,\; S \to B,\; S \to A$.
:::

:::ro-visual Graphe Bellman-Ford · TD2 Graphes Ex. 1 (chemin optimal S → A → B → C → D, poids 8)
{
  "type": "graph",
  "title": "TD2 Graphes Ex. 1 · Arc négatif A → B (−2) · Chemin optimal de poids 5 − 2 + 3 + 2 = 8",
  "directed": true,
  "width": 580,
  "height": 240,
  "nodes": [
    { "id": "S", "x": 65, "y": 120, "tone": "source", "badge": "d=0" },
    { "id": "A", "x": 205, "y": 48, "tone": "done", "badge": "d=5" },
    { "id": "B", "x": 205, "y": 192, "tone": "done", "badge": "d=3", "badgePos": "bottom" },
    { "id": "C", "x": 365, "y": 120, "tone": "done", "badge": "d=6" },
    { "id": "D", "x": 510, "y": 120, "tone": "target", "badge": "d=8" }
  ],
  "edges": [
    { "from": "S", "to": "A", "weight": 5, "state": "path" },
    { "from": "S", "to": "B", "weight": 8 },
    { "from": "A", "to": "B", "weight": -2, "state": "path" },
    { "from": "A", "to": "C", "weight": 4 },
    { "from": "B", "to": "C", "weight": 3, "state": "path" },
    { "from": "C", "to": "D", "weight": 2, "state": "path" }
  ],
  "note": "Comme les arcs sont relâchés dans l'ordre inverse du chemin optimal, chaque passe ne propage la vraie distance que d'un seul sommet !"
}
:::

:::correction Solution détaillée (Exercice 1 · Bellman-Ford)
Le graphe compte **$n = 5$ sommets** $\implies$ au maximum **$n - 1 = 4$ passes** de relâchement, plus une **5e passe de vérification** (absence de cycle négatif).

:::simplex Exercice 1 · Tableau des distances à la fin de chaque passe
| Fin de passe | $S$ | $A$ | $B$ | $C$ | $D$ | Arcs ayant provoqué une mise à jour |
|---|---:|---:|---:|---:|---:|---|
| $0$ (départ) | $0$ | $\infty$ | $\infty$ | $\infty$ | $\infty$ | Initialisation |
| **Passe 1** | $0$ | [upd]$5$ | [upd]$8$ | $\infty$ | $\infty$ | $S \to B (8),\; S \to A (5)$ |
| **Passe 2** | $0$ | $5$ | [upd]$3$ | [upd]$9$ | $\infty$ | $A \to C (5+4=9),\; A \to B (5-2=3)$ |
| **Passe 3** | $0$ | $5$ | $3$ | [upd]$6$ | [upd]$11$ | $C \to D (9+2=11),\; B \to C (3+3=6)$ |
| **Passe 4** | $0$ | $5$ | $3$ | $6$ | [upd]$8$ | $C \to D (6+2=8)$ |
| **Passe 5 (vérif.)** | $0$ | $5$ | $3$ | $6$ | [opt]$8$ | Aucun changement $\implies$ pas de cycle négatif ✓ |
:::

- **Plus court chemin de $S$ à $D$** : **$S \to A \to B \to C \to D$**, de poids total $5 + (-2) + 3 + 2 = \mathbf{8}$.
:::

## Exercice 2 : Algorithme de Kruskal (7 sites, 11 liaisons)

:::ro-visual ACM par Kruskal · TD2 Graphes Ex. 2 (6 arêtes retenues, coût minimal = 39 k€)
{
  "type": "graph",
  "title": "TD2 Graphes Ex. 2 · Arbre Couvrant Minimum (6 arêtes en vert, poids total = 39 k€)",
  "directed": false,
  "width": 580,
  "height": 260,
  "nodes": [
    { "id": "A", "x": 75, "y": 115, "tone": "accent" },
    { "id": "B", "x": 225, "y": 42, "tone": "accent" },
    { "id": "C", "x": 425, "y": 42, "tone": "accent" },
    { "id": "D", "x": 155, "y": 212, "tone": "accent" },
    { "id": "E", "x": 345, "y": 122, "tone": "accent" },
    { "id": "F", "x": 270, "y": 224, "tone": "accent" },
    { "id": "G", "x": 480, "y": 216, "tone": "accent" }
  ],
  "edges": [
    { "from": "A", "to": "D", "weight": 5, "state": "tree" },
    { "from": "C", "to": "E", "weight": 5, "state": "tree" },
    { "from": "D", "to": "F", "weight": 6, "state": "tree" },
    { "from": "A", "to": "B", "weight": 7, "state": "tree" },
    { "from": "B", "to": "E", "weight": 7, "state": "tree" },
    { "from": "B", "to": "C", "weight": 8, "state": "rejected" },
    { "from": "E", "to": "F", "weight": 8, "state": "rejected" },
    { "from": "B", "to": "D", "weight": 9, "state": "rejected" },
    { "from": "E", "to": "G", "weight": 9, "state": "tree" },
    { "from": "F", "to": "G", "weight": 11, "state": "rejected" },
    { "from": "D", "to": "E", "weight": 15, "state": "rejected" }
  ],
  "note": "Arêtes retenues : AD(5), CE(5), DF(6), AB(7), BE(7), EG(9) → 6 = 7 − 1 arêtes pour un coût minimal de 39 k€."
}
:::

:::correction Tableau complet d’exécution de Kruskal (Exercice 2)
:::simplex Exercice 2 · Exécution de Kruskal (arêtes triées par poids croissant)
| # | Arête | Poids | Composantes avant l’arête | Décision | Cumulé |
|---:|---|---:|---|---|---:|
| 1 | $\{A, D\}$ | $5$ | $\{A\}, \{D\}$ distinctes | [ok]Retenue (1/6) | $5$ |
| 2 | $\{C, E\}$ | $5$ | $\{C\}, \{E\}$ distinctes | [ok]Retenue (2/6) | $10$ |
| 3 | $\{D, F\}$ | $6$ | $\{A, D\}, \{F\}$ distinctes | [ok]Retenue (3/6) | $16$ |
| 4 | $\{A, B\}$ | $7$ | $\{A, D, F\}, \{B\}$ distinctes | [ok]Retenue (4/6) | $23$ |
| 5 | $\{B, E\}$ | $7$ | $\{A, B, D, F\}, \{C, E\}$ distinctes | [ok]Retenue (5/6) | $30$ |
| 6 | $\{B, C\}$ | $8$ | $B, C$ dans $\{A, B, C, D, E, F\}$ (cycle !) | [rej]Rejetée | $30$ |
| 7 | $\{E, F\}$ | $8$ | $E, F$ dans $\{A, B, C, D, E, F\}$ (cycle !) | [rej]Rejetée | $30$ |
| 8 | $\{B, D\}$ | $9$ | $B, D$ dans $\{A, B, C, D, E, F\}$ (cycle !) | [rej]Rejetée | $30$ |
| 9 | $\{E, G\}$ | $9$ | $\{A..F\}, \{G\}$ distinctes | [ok]Retenue (6/6) | [opt]$39$ |
| 10 | $\{F, G\}$ | $11$ | Toutes réunies (cycle !) | [rej]Rejetée | $39$ |
| 11 | $\{D, E\}$ | $15$ | Toutes réunies (cycle !) | [rej]Rejetée | $39$ |

**Vérification** : l’ACM comporte bien **$n - 1 = 7 - 1 = 6$ arêtes** ($\{A,D\}, \{C,E\}, \{D,F\}, \{A,B\}, \{B,E\}, \{E,G\}$) pour un **poids total minimal de $39\text{ k€}$** !
:::
:::`,
  },

  /* =========================================================================
     EXAMEN SESSION NORMALE 2025–2026 (Corrigé Complet)
     ========================================================================= */
  {
    id: 'exam2026',
    chapterId: 'ch7',
    title: 'Examen Session Normale 2025–2026 · Corrigé Complet',
    content: String.raw`## L’essentiel

Sujet officiel de l’**Examen de la Session Normale 2025–2026** (FS Tétouan · Filière SMI-S5 · Durée : **1 h 30**).
Il combine les trois piliers pratiques de la Programmation Linéaire :
1. **Exercice I** : Modélisation d’un problème industriel (Chaises & Tables, 3 départements + contrainte contractuelle + contrainte de ratio de marché).
2. **Exercice II.a** : Résolution **obligatoirement par la méthode du tableau du Simplexe**.
3. **Exercice II.b** : **Vérification par la méthode graphique** confirmant exactement la même solution optimale $(x_1^*, x_2^*) = (2, 5)$ et $Z^* = 31$.

:::source Sujet officiel · Examen Session Normale RO 2025–2026
- assets/ro/tds/exam-2026-p1.webp | Feuille officielle de l’Examen Session Normale 2025–2026 (SMI-S5, 1h30)
:::

## Exercice I : Modélisation (Fabricant de meubles)

:::enonce Exercice I (Examen Normale 2025–2026)
Un fabricant produit des **chaises** et des **tables** sur 3 départements :
- **Menuiserie** (cap. $160\text{ h/sem}$) : $2\text{ h}$/chaise, $4\text{ h}$/table.
- **Assemblage** (cap. $180\text{ h/sem}$) : $3\text{ h}$/chaise, $2\text{ h}$/table.
- **Finition** (cap. $120\text{ h/sem}$) : $1\text{ h}$/chaise, $3\text{ h}$/table.
- **Profits unitaires** : $45\text{ \$}$/chaise, $80\text{ \$}$/table.
- **Contraintes supplémentaires** : produire au moins $10$ chaises/semaine ; le nombre de tables ne peut pas dépasser le double du nombre de chaises ; quantités non négatives.
:::

:::correction Corrigé rédigé type examen (Exercice I)
- **1. Variables de décision** :
  - $x_1$ : nombre de **chaises** à produire par semaine.
  - $x_2$ : nombre de **tables** à produire par semaine.
- **2. Fonction objectif (maximiser le profit hebdomadaire en dollars)** :
  $$\max \; Z = 45x_1 + 80x_2$$
- **3. Contraintes** :
  $$\begin{cases}
  2x_1 + 4x_2 \le 160 & \text{(Capacité Menuiserie)} \\
  3x_1 + 2x_2 \le 180 & \text{(Capacité Assemblage)} \\
  x_1 + 3x_2 \le 120 & \text{(Capacité Finition)} \\
  x_1 \ge 10 & \text{(Obligation contractuelle : au moins 10 chaises)} \\
  x_2 \le 2x_1 \iff -2x_1 + x_2 \le 0 & \text{(Tables } \le \text{ double des chaises)} \\
  x_1 \ge 0, \;\; x_2 \ge 0 & \text{(Non-négativité ; } x_1 \ge 10 \text{ implique déjà } x_1 \ge 0\text{)}
  \end{cases}$$

:::piege Point de vigilance sur la contrainte de ratio
Relisez bien la phrase : *« le nombre de tables ne peut pas dépasser le double du nombre de chaises »* $\implies$ si l’on fait $10$ chaises, on peut faire au maximum $20$ tables, donc **$x_2 \le 2x_1$** (et surtout PAS $2x_2 \le x_1$ !).
:::
:::

## Exercice II : Simplexe en tableau + Vérification graphique

:::enonce Exercice II (Examen Normale 2025–2026)
$$\max \; Z = 3x_1 + 5x_2 \quad \text{s.c.} \quad \begin{cases} 2x_1 + x_2 \le 10 \\ x_1 + 2x_2 \le 12 \\ x_1 + x_2 \le 7 \\ x_1, x_2 \ge 0 \end{cases}$$
**a)** Résoudre par la méthode du **tableau du Simplexe** (obligatoire).
**b)** Appliquer la **méthode graphique** et vérifier que l’on obtient la même solution.
:::

:::correction Corrigé complet · Partie a) Méthode du tableau du Simplexe
### Mise sous forme standard
On ajoute trois variables d’écart $e_1, e_2, e_3 \ge 0$ :
$$2x_1 + x_2 + e_1 = 10, \qquad x_1 + 2x_2 + e_2 = 12, \qquad x_1 + x_2 + e_3 = 7, \qquad -Z + 3x_1 + 5x_2 = 0$$
SBR initiale : $(x_1, x_2, e_1, e_2, e_3) = (0, 0, 10, 12, 7)$, $Z = 0$.

### Itération 1 : $x_2$ entre ($+5 > +3$), $e_2$ sort (ratio min $= 6$), pivot $= 2$

:::simplex Examen 2026 · Tableau initial (Itération 1)
| Base | $x_1$ | [enter]$x_2$ | $e_1$ | $e_2$ | $e_3$ | [rhs]$C$ | [ratio]Ratio $\theta_i$ |
|---|---:|---:|---:|---:|---:|---:|---:|
| $e_1$ | $2$ | $1$ | $1$ | $0$ | $0$ | $10$ | $10/1 = 10$ |
| [leave]$e_2$ | $1$ | [pivot]$2$ | $0$ | $1$ | $0$ | $12$ | [min]$12/2 = 6$ |
| $e_3$ | $1$ | $1$ | $0$ | $0$ | $1$ | $7$ | $7/1 = 7$ |
| [obj]$-Z$ | $3$ | $5$ | $0$ | $0$ | $0$ | $0$ | · |

Opérations : $L_2' \leftarrow \frac{1}{2} L_2$, puis $L_1' \leftarrow L_1 - L_2'$, $L_3' \leftarrow L_3 - L_2'$ et $L_4' \leftarrow L_4 - 5 L_2'$.
:::

### Itération 2 : $x_1$ entre ($+1/2 > 0$), $e_3$ sort (ratio min $= 2$), pivot $= 1/2$

:::simplex Examen 2026 · Tableau après Itération 1 (Itération 2)
| Base | [enter]$x_1$ | $x_2$ | $e_1$ | $e_2$ | $e_3$ | [rhs]$C$ | [ratio]Ratio $\theta_i$ |
|---|---:|---:|---:|---:|---:|---:|---:|
| $e_1$ | $3/2$ | $0$ | $1$ | $-1/2$ | $0$ | $4$ | $4/(3/2) = 8/3 \approx 2{,}67$ |
| $x_2$ | $1/2$ | $1$ | $0$ | $1/2$ | $0$ | $6$ | $6/(1/2) = 12$ |
| [leave]$e_3$ | [pivot]$1/2$ | $0$ | $0$ | $-1/2$ | $1$ | $1$ | [min]$1/(1/2) = 2$ |
| [obj]$-Z$ | $1/2$ | $0$ | $0$ | $-5/2$ | $0$ | $-30$ | · |

Opérations : $L_3'' \leftarrow 2 L_3'$, puis $L_1'' \leftarrow L_1' - \frac{3}{2} L_3''$, $L_2'' \leftarrow L_2' - \frac{1}{2} L_3''$ et $L_4'' \leftarrow L_4' - \frac{1}{2} L_3''$.
:::

### Tableau final optimal (tous les coefficients de $-Z$ sont $\le 0$ !)

:::simplex Examen 2026 · Tableau optimal final
| Base | $x_1$ | $x_2$ | $e_1$ | $e_2$ | $e_3$ | [rhs]$C$ |
|---|---:|---:|---:|---:|---:|---:|
| $e_1$ | $0$ | $0$ | $1$ | $1$ | $-3$ | $1$ |
| $x_2$ | $0$ | $1$ | $0$ | $1$ | $-1$ | [ok]$5$ |
| $x_1$ | $1$ | $0$ | $0$ | $-1$ | $2$ | [ok]$2$ |
| [obj]$-Z$ | $0$ | $0$ | $0$ | $-2$ | $-1$ | [opt]$-31$ |

**Solution optimale unique** : **$x_1^* = 2$, $x_2^* = 5$**, $e_1 = 1, e_2 = 0, e_3 = 0$, et **$Z^* = 3(2) + 5(5) = 31$**.
:::
:::

### Partie b) Vérification par la méthode graphique interactive

Faites coulisser la droite $Z = 3x_1 + 5x_2$ ci-dessous pour constater qu’elle quitte le polyèdre convexe exactement au sommet **$(2, 5)$** avec **$Z^* = 31$** :

:::ro-visual Examen Normale 2025–2026 · Vérification graphique de l’Exercice II
{
  "type": "lp2d",
  "title": "Examen 2026 Ex. II : max Z = 3x₁ + 5x₂ · Optimum (2, 5) · Z* = 31",
  "xMax": 12,
  "yMax": 11,
  "constraints": [
    { "a": 2, "b": 1, "rhs": 10, "op": "<=", "label": "2x₁ + x₂ = 10", "labelT": 0.25, "labelDx": 42 },
    { "a": 1, "b": 2, "rhs": 12, "op": "<=", "label": "x₁ + 2x₂ = 12", "labelT": 0.70, "labelDy": -10 },
    { "a": 1, "b": 1, "rhs": 7, "op": "<=", "label": "x₁ + x₂ = 7", "labelT": 0.62, "labelDx": 34 }
  ],
  "objective": { "c1": 3, "c2": 5, "sense": "max", "zOpt": 31, "zMin": 0, "zMax": 40, "label": "3x₁ + 5x₂" },
  "vertices": [
    { "x": 0, "y": 0, "label": "(0,0) Z=0", "dx": 8, "dy": -8 },
    { "x": 5, "y": 0, "label": "(5,0) Z=15", "dx": 6, "dy": -10 },
    { "x": 3, "y": 4, "label": "(3,4) Z=29", "dx": 10, "dy": 4 },
    { "x": 2, "y": 5, "label": "Optimum (2,5) · Z*=31", "optimal": true, "dx": 10, "dy": -10 },
    { "x": 0, "y": 6, "label": "(0,6) Z=30", "dx": 10, "dy": -6 }
  ],
  "note": "Le sommet (2,5) est l'intersection des contraintes actives x₁+2x₂=12 et x₁+x₂=7 (la contrainte 2x₁+x₂ ≤ 10 a un écart e₁ = 10 − 9 = 1)."
}
:::

| Sommet | Intersection | Coordonnées $(x_1, x_2)$ | Valeur $Z = 3x_1 + 5x_2$ |
|---|---|---:|---:|
| $O$ | $x_1 = 0,\; x_2 = 0$ | $(0, 0)$ | $0$ |
| $A$ | $2x_1+x_2=10,\; x_2=0$ | $(5, 0)$ | $15$ |
| $B$ | $2x_1+x_2=10,\; x_1+x_2=7$ | $(3, 4)$ | $29$ |
| **$C^*$** | **$x_1+2x_2=12,\; x_1+x_2=7$** | **$(2, 5)$** | **$31$ (Max)** |
| $D$ | $x_1=0,\; x_1+2x_2=12$ | $(0, 6)$ | $30$ |

**Conclusion** : la méthode graphique retrouve exactement **$x_1^* = 2,\; x_2^* = 5,\; Z^* = 31$**, en parfait accord avec le tableau final du Simplexe !`,
  }
];
