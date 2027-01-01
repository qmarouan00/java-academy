window.RO_CHAPTERS = window.RO_CHAPTERS || [];
window.RO_CHAPTERS.push({
  id: 'ch1',
  number: 1,
  title: 'Introduction à la RO & Modélisation Linéaire',
  duration: '2 h 00',
  tag: 'Modélisation PL',
  description: 'Comprendre la démarche scientifique de la Recherche Opérationnelle, identifier les variables de décision, construire une fonction objectif et traduire des contraintes métier en Programme Linéaire (PL).',
  topics: [
    {
      id: 'ch1-intro-ro',
      title: 'Qu’est-ce que la Recherche Opérationnelle et un modèle d’optimisation ?',
      content: String.raw`## L’essentiel

- La **Recherche Opérationnelle (RO)** (aussi appelée *science de la décision* ou *science de la gestion*) est une approche scientifique visant à prendre les **meilleures décisions possibles** lorsque des **ressources sont limitées**.
- Née pendant la Seconde Guerre mondiale (*Military Operations Research* : déploiement de radars, gestion des convois), elle s’applique aujourd’hui à la production industrielle, la logistique, la finance, les télécoms et l’informatique.
- Tout **modèle d’optimisation** repose sur **trois briques indissociables** :
  1. **Variables de décision** ($x_1, x_2, \dots, x_n$) : les quantités contrôlables que l’on cherche à déterminer.
  2. **Fonction objectif** (ou *fonction économique*) $Z = f(x_1, \dots, x_n)$ : la grandeur à **maximiser** (profit, rendement) ou **minimiser** (coût, temps, distance).
  3. **Contraintes** : les restrictions imposées aux variables (capacités, demandes, budgets, non-négativité $x_j \ge 0$).

## Chaîne de modélisation en RO

:::diagram
type: flow
dir: LR
title: De la situation réelle à la décision optimale
node p "Problème réel" [muted]
  sub: Ressources limitées, coûts, délais
node m "Modèle mathématique" [accent]
  sub: Variables, Objectif Z, Contraintes
node r "Résolution exacte" [green]
  sub: Graphique, Simplexe, Branch & Bound
node d "Décision métier" [amber]
  sub: Plan optimal & analyse de sensibilité
p -> m : Abstraction
m -> r : Algorithme
r -> d : Interprétation
:::

## Linéarité : quand un modèle est-il un Programme Linéaire (PL) ?

:::definition Fonction et inégalité linéaires
Une fonction $f(x_1, \dots, x_n)$ est **linéaire** si et seulement si elle s’écrit comme combinaison linéaire à coefficients constants :
$$f(x_1, x_2, \dots, x_n) = c_1 x_1 + c_2 x_2 + \dots + c_n x_n = \sum_{j=1}^{n} c_j x_j$$
Un problème d’optimisation est un **Programme Linéaire (PL)** lorsque :
- la fonction objectif est linéaire ;
- chaque contrainte est une équation ($=$) ou inégalité ($\le$, $\ge$) linéaire ;
- une contrainte de signe est précisée pour chaque variable (souvent $x_j \ge 0$).
:::

### Test rapide : linéaire ou non linéaire ?

| Expression | Linéaire ? | Pourquoi ? |
|---|---|---|
| $-2x_1 + 5x_2 - x_3 \le 4$ | **Oui** | Combinaison linéaire de $x_1, x_2, x_3$ à coefficients constants. |
| $2x_1 x_2 + 2x_3 + 3x_4 \le 2$ | **Non** | Produit de deux variables ($x_1 x_2$) : terme bilinéaire. |
| $e^a x_1 + \ln(b) x_2 \le x_3 + c$ ($a,b,c$ constantes) | **Oui** | $e^a$ et $\ln(b)$ sont des **constantes** multipliant $x_1$ et $x_2$ ! |
| $(x_1 + 2x_2)(x_2 + x_3) \le 4$ | **Non** | En développant, on obtient $x_1 x_2, x_2^2, x_2 x_3$ (degré 2). |
| $(x_1 + 2x_2) + (x_2 + x_3) \le 4$ | **Oui** | Se simplifie en $x_1 + 3x_2 + x_3 \le 4$. |

:::piege Piège classique d’examen
Ne vous laissez pas impressionner par $e^a x_1 + \ln(b) x_2$ : tant que $a$ et $b$ sont des **constantes** connues et que les **variables** $x_j$ apparaissent uniquement au degré 1 (sans produit $x_i x_j$, ni $\sqrt{x_i}$, ni $1/x_i$), l’expression est parfaitement **linéaire**.
:::

:::source Support officiel · Cours RO_01 (Diapos 2, 6 & 9)
- assets/ro/cours/ro01-p02-def.webp | Diapo 2 : Définition de la Recherche Opérationnelle (Pr. Mohamed Chahhou)
- assets/ro/cours/ro01-p06-modele.webp | Diapo 6 : Les trois composantes d’un modèle d’optimisation
- assets/ro/cours/ro01-p09-lineaire.webp | Diapo 9 : Définition mathématique d’une fonction et d’une inégalité linéaires
:::`,
    },
    {
      id: 'ch1-formulation',
      title: 'Méthodologie de formulation & exemples classiques (Production, Usine)',
      content: String.raw`## L’essentiel

- Pour modéliser un problème textuel en Programme Linéaire sans erreur, suivez toujours **4 étapes strictes** :
  1. **Identifier les variables de décision** avec leurs **unités exactes** (ex. nombre d’unités par jour, kg dans 1 kg de mélange, conteneurs expédiés).
  2. **Écrire la fonction objectif** en vérifiant le sens ($\max$ ou $\min$) et en soustrayant les coûts du prix de vente si l’on parle de **profit net**.
  3. **Traduire chaque contrainte** en vérifiant la **cohérence des unités** (ex. convertir un stock annuel en stock mensuel !).
  4. **Ajouter les contraintes de signe** ($x_j \ge 0$) ou d’intégralité si imposées.

## Exemple 1 du cours : Production sur 3 machines

Une entreprise fabrique 2 produits ($A$ et $B$) sur 3 machines :

| Ressource / Donnée | Produit $A$ ($x_1$) | Produit $B$ ($x_2$) | Disponibilité |
|---|---:|---:|---:|
| Machine 1 (heures) | $1$ | $0$ | $\le 4\text{ h}$ |
| Machine 2 (heures) | $0$ | $2$ | $\le 12\text{ h}$ |
| Machine 3 (heures) | $3$ | $2$ | $\le 18\text{ h}$ |
| **Profit unitaire (Dh)** | **$3$** | **$5$** | **À maximiser** |

Le programme linéaire associé s’écrit immédiatement :

$$\begin{aligned}
\max \; Z &= 3x_1 + 5x_2 \\
\text{s.c. } &\begin{cases}
x_1 \le 4 & \text{(Machine 1)} \\
2x_2 \le 12 & \text{(Machine 2)} \\
3x_1 + 2x_2 \le 18 & \text{(Machine 3)} \\
x_1, x_2 \ge 0
\end{cases}
\end{aligned}$$

## Exemple 2 du cours : Calcul du profit net (Usine $P_1, P_2$)

Lorsque l’énoncé donne séparément **prix de vente** et **coûts de fabrication**, il faut d’abord calculer le **profit unitaire net** :

$$\text{Profit unitaire} = \text{Prix de vente} - (\text{Coût matière première} + \text{Coût main d’œuvre})$$

- Pour $P_1$ : $10 - (2 + 5) = \mathbf{3}$
- Pour $P_2$ : $8 - (2 + 4) = \mathbf{2}$

Avec les temps machine ($2x_1 + x_2 \le 9$) et temps d’emballage ($x_1 + 2x_2 \le 9$), on obtient le modèle :

$$\begin{aligned}
\max \; Z &= 3x_1 + 2x_2 \\
\text{s.c. } &\begin{cases}
2x_1 + x_2 \le 9 & \text{(Temps machine)} \\
x_1 + 2x_2 \le 9 & \text{(Temps d’emballage)} \\
x_1, x_2 \ge 0
\end{cases}
\end{aligned}$$

## Familles classiques de problèmes de modélisation

| Famille | Exemple du cours / TD | Variables typiques | Contraintes typiques |
|---|---|---|---|
| **Mix de production** | Usine $P_1/P_2$, Examen 2026 (Chaises/Tables) | $x_j$ : quantité du produit $j$ | Capacités machines ($\le$), quotas min ($\ge$), ratios demande |
| **Transport** | TD1 Ex. 1 (Dépôts $D_1, D_2 \to$ Magasins $A, B, C$) | $x_{ij}$ : flux de la source $i$ vers $j$ | Offre max par dépôt ($\le$), demande exacte par magasin ($=$) |
| **Mélange / Diète** | TD1 Ex. 3 (Calcaire, Maïs, Soja) | $x_j$ : fraction dans 1 kg | Somme $= 1$, seuils min/max en nutriments |
| **Planification multi-périodes** | TD1 Ex. 4 (Production + Stockage sur 3 mois) | $x_t, y_t, I_t$ par période $t$ | Équation de bilan de stock : $I_{t-1} + x_t + y_t - D_t = I_t$ |
| **Horaires / Personnel** | TD1 Ex. 5 (5 jours travaillés, 2 jours repos) | $x_j$ : employés démarrant le jour $j$ | Couverture de chaque jour par les 5 équipes présentes |

:::exam Checklist de vérification avant de rendre une modélisation
1. **Unités homogènes** : mois vs année (diviser par 12), heures vs minutes, pourcentages vs kg.
2. **Contraintes de ratio** : « les tables ne dépassent pas le double des chaises » s’écrit $x_T \le 2 x_C \iff -2x_C + x_T \le 0$ (attention à ne pas inverser le facteur 2 !).
3. **Non-négativité** : ne jamais oublier d’écrire $x_1, \dots, x_n \ge 0$ (sinon le modèle est incomplet à l’examen).
:::

:::source Support officiel · Cours RO_01 (Diapos 12 & 14)
- assets/ro/cours/ro01-p12-ex-usine.webp | Diapo 12 : Tableau des données de l’exemple de l’usine (P1 et P2)
- assets/ro/cours/ro01-p14-formulation.webp | Diapo 14 : Formulation finale du programme linéaire associé
:::`,
    }
  ]
});
