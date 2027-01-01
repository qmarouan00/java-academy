window.RO_CHAPTERS = window.RO_CHAPTERS || [];
window.RO_CHAPTERS.push({
  id: 'ch7',
  number: 7,
  title: 'Arbres Couvrants Minimum (Kruskal) & Annales',
  duration: '2 h 30',
  tag: 'ACM · Kruskal · Examen 2026',
  description: 'Maîtriser les propriétés des arbres, la propriété de la coupe justifiant la méthode gloutonne, l’algorithme de Kruskal pas à pas, le TD2 Graphes et le corrigé complet de l’Examen Session Normale 2025–2026.',
  topics: [
    {
      id: 'ch7-arbres-kruskal',
      title: 'Arbres, propriété de la coupe et algorithme de Kruskal',
      content: String.raw`## L’essentiel

- **Objectif de l’Arbre Couvrant de Poids Minimum (ACM / *MST*)** : relier tous les $n$ sites d’un réseau connexe (fibre optique, électricité, routes) **sans cycle** et au **coût total minimal**.

:::definition Arbre & 5 propriétés équivalentes
Un **arbre** est un graphe **connexe** et **sans cycle**. Pour tout graphe $T$ à $n$ sommets, les propriétés suivantes sont équivalentes :
1. $T$ est connexe et sans cycle.
2. $T$ est connexe et possède exactement **$n - 1$ arêtes**.
3. $T$ est sans cycle et possède exactement **$n - 1$ arêtes**.
4. Entre toute paire de sommets de $T$, il existe un **unique chemin simple**.
5. Retirer n’importe quelle arête déconnecte $T$ en 2 composantes ; ajouter n’importe quelle arête crée exactement **un cycle**.
:::

- **Pourquoi le glouton réussit-il ici ? (Propriété de la coupe)** : pour toute **coupe** (partition des sommets en deux groupes non vides $S$ et $V \setminus S$), l’arête de **poids minimum traversant la coupe** appartient forcément à un ACM ! *(En revanche, sur un graphe non connexe, Kruskal construit une **forêt couvrante**).*

## Algorithme de Kruskal : pas à pas

1. **Trier** toutes les arêtes $E$ par **poids croissant**.
2. Initialiser une forêt où chaque sommet forme sa propre composante $\{v\}$, et $T = \emptyset$.
3. Parcourir les arêtes triées une par une :
   - Si ses deux extrémités sont dans **deux composantes différentes** : **retenir** l’arête et fusionner leurs composantes (via *Union-Find*).
   - Si ses deux extrémités sont **déjà dans la même composante** : **rejeter** l’arête (elle créerait un cycle !).
4. **S’arrêter** dès que **$n - 1$ arêtes** ont été retenues. Complexité : **$O(m \log m)$** (dominée par le tri).

## Application au graphe fil rouge du cours (Cours 2, Diapos 2–11)

Relier les 6 sites $A, B, C, D, E, F$ ($n = 6 \implies$ il faut exactement **$5$ arêtes**) :

:::ro-visual Arbre Couvrant Minimum obtenu par Kruskal (poids total = 13 k€)
{
  "type": "graph",
  "title": "ACM par Kruskal sur les 6 sites A–F (5 arêtes retenues en vert, poids total = 13)",
  "directed": false,
  "width": 580,
  "height": 250,
  "cutPath": "M 290 15 Q 275 125 290 240",
  "cutLabel": "Coupe exemple : min = (B, D) poids 5",
  "cutLabelX": 292,
  "cutLabelY": 16,
  "nodes": [
    { "id": "A", "x": 85, "y": 125, "tone": "accent" },
    { "id": "B", "x": 215, "y": 55, "tone": "accent" },
    { "id": "C", "x": 215, "y": 195, "tone": "accent" },
    { "id": "D", "x": 370, "y": 55, "tone": "green" },
    { "id": "E", "x": 370, "y": 195, "tone": "green" },
    { "id": "F", "x": 500, "y": 125, "tone": "green" }
  ],
  "edges": [
    { "from": "A", "to": "B", "weight": 4, "state": "rejected" },
    { "from": "A", "to": "C", "weight": 2, "state": "tree" },
    { "from": "B", "to": "C", "weight": 1, "state": "tree" },
    { "from": "B", "to": "D", "weight": 5, "state": "tree" },
    { "from": "C", "to": "D", "weight": 8, "state": "rejected" },
    { "from": "C", "to": "E", "weight": 10, "state": "rejected" },
    { "from": "D", "to": "E", "weight": 2, "state": "tree" },
    { "from": "D", "to": "F", "weight": 6, "state": "rejected" },
    { "from": "E", "to": "F", "weight": 3, "state": "tree" }
  ],
  "note": "Toutes les arêtes retenues forment un arbre connexe sans cycle de 5 arêtes : 1 + 2 + 2 + 3 + 5 = 13 k€ (au lieu de 41 k€ pour tout câbler)."
}
:::

:::simplex Tableau d’exécution de Kruskal sur le graphe fil rouge
| # | Arête | Poids | Composantes avant | Décision | Poids cumulé |
|---:|---|---:|---|---|---:|
| 1 | $\{B, C\}$ | $1$ | $\{B\}$ et $\{C\}$ séparées | [ok]Retenue (1/5) | $1$ |
| 2 | $\{A, C\}$ | $2$ | $\{A\}$ et $\{B, C\}$ | [ok]Retenue (2/5) | $3$ |
| 3 | $\{D, E\}$ | $2$ | $\{D\}$ et $\{E\}$ | [ok]Retenue (3/5) | $5$ |
| 4 | $\{E, F\}$ | $3$ | $\{D, E\}$ et $\{F\}$ | [ok]Retenue (4/5) | $8$ |
| 5 | $\{A, B\}$ | $4$ | $A, B \in \{A, B, C\}$ (cycle !) | [rej]Rejetée | $8$ |
| 6 | $\{B, D\}$ | $5$ | $\{A, B, C\}$ et $\{D, E, F\}$ | [ok]Retenue (5/5) | [opt]$13$ |

**STOP** : $5 = n - 1$ arêtes retenues · inutile de tester $\{D, F\}(6)$, $\{C, D\}(8)$ et $\{C, E\}(10)$ !
:::

:::exam Vérification systématique d’un résultat Kruskal (Cours 2 Diapo 11)
1. **Nombre d’arêtes** : exactement $n - 1$ (ici $6 - 1 = 5$).
2. **Acyclicité** : aucun cycle formé.
3. **Connexité** : tous les $n$ sommets sont dans une seule composante.
4. **Unicité** : si tous les poids sont distincts, l’ACM est unique ; s’il y a des égalités (ex. deux arêtes de poids 2), plusieurs ACM de même poids minimal peuvent exister.
:::

:::source Support officiel · Cours 2 · Arbres Couvrants Minimum (Diapos 3, 6, 7 & 10)
- assets/ro/cours/g2-p03-arbre.webp | Diapo 3 : Définition d’un arbre et ses 5 propriétés équivalentes
- assets/ro/cours/g2-p06-coupe.webp | Diapo 6 : Propriété de la coupe justifiant l’optimalité gloutonne
- assets/ro/cours/g2-p07-kruskal-principe.webp | Diapo 7 : Principe de l’algorithme de Kruskal
- assets/ro/cours/g2-p10-kruskal-res.webp | Diapo 10 : Exécution finale de Kruskal sur le graphe fil rouge (poids 13)
:::`,
    }
  ]
});
