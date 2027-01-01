window.RO_CHAPTERS = window.RO_CHAPTERS || [];
window.RO_CHAPTERS.push({
  id: 'ch6',
  number: 6,
  title: 'Théorie des Graphes & Plus Courts Chemins',
  duration: '3 h 00',
  tag: 'Graphes · Dijkstra · Bellman-Ford',
  description: 'Maîtriser le vocabulaire fondamental des graphes, les représentations en machine (matrice vs liste d’adjacence), l’opération de relâchement et les deux algorithmes de plus court chemin : Dijkstra et Bellman-Ford.',
  topics: [
    {
      id: 'ch6-vocabulaire-representation',
      title: 'Vocabulaire des graphes, lemme des degrés et représentations en machine',
      content: String.raw`## L’essentiel

- Un **graphe** $G = (V, E)$ est défini par un ensemble fini de **sommets** $V$ ($n = |V|$) et un ensemble de liens $E$ ($m = |E|$) :
  - **Graphe non orienté** : les liens sont des **arêtes** $\{u, v\}$ (relations symétriques : routes à double sens, câbles réseau).
  - **Graphe orienté** : les liens sont des **arcs** $(u, v)$ munis d’un sens ($u$ origine, $v$ extrémité : sens uniques, dépendances de tâches).
  - **Graphe pondéré** : chaque arête/arc $e$ porte un **poids** $w(e) \in \mathbb{R}$ (distance, durée, coût, gain).

## Propriétés clés et lemme des poignées de main

:::definition Degrés, chemins, cycles et connexité
- **Degré** $\deg(v)$ (non orienté) : nombre d’arêtes incidentes à $v$.
  - **Lemme des poignées de main** : $\displaystyle \sum_{v \in V} \deg(v) = 2m$.
  - *Conséquence directe* : le nombre de sommets de **degré impair** est **toujours pair** !
- **Degrés orientés** : degré sortant $d^+(u)$ (arcs quittant $u$), degré entrant $d^-(u)$ (arcs entrant en $u$), avec $\sum d^+(u) = \sum d^-(u) = m$.
- **Chaîne / Chemin** : suite de sommets reliés consécutivement. **Longueur** = nombre d’arêtes/arcs ; **Poids** = somme des poids des arêtes/arcs *(un chemin plus long en nombre d’arêtes peut être moins lourd en poids !)*.
- **Cycle / Circuit** : chaîne/chemin fermé revenant au point de départ sans répéter de sommet intermédiaire.
- **Connexité** : un graphe non orienté est **connexe** si tout sommet est accessible depuis tout autre ; sinon il se partitionne en **composantes connexes** (et si $t$ est hors de la composante de $s$, $\text{dist}(s, t) = +\infty$).
:::

## Graphe de référence du cours (Cours 1, Diapos 7 & 9)

:::ro-visual Graphe de référence non orienté pondéré (n = 6, m = 9)
{
  "type": "graph",
  "title": "Graphe fil rouge du cours (n = 6 sommets, m = 9 arêtes, ∑deg = 18 = 2m)",
  "directed": false,
  "width": 580,
  "height": 250,
  "nodes": [
    { "id": "A", "x": 85, "y": 125, "tone": "source", "badge": "deg=2" },
    { "id": "B", "x": 215, "y": 55, "badge": "deg=3" },
    { "id": "C", "x": 215, "y": 195, "badge": "deg=4", "badgePos": "bottom" },
    { "id": "D", "x": 370, "y": 55, "badge": "deg=4" },
    { "id": "E", "x": 370, "y": 195, "badge": "deg=3", "badgePos": "bottom" },
    { "id": "F", "x": 500, "y": 125, "tone": "green", "badge": "deg=2" }
  ],
  "edges": [
    { "from": "A", "to": "B", "weight": 4 },
    { "from": "A", "to": "C", "weight": 2 },
    { "from": "B", "to": "C", "weight": 1 },
    { "from": "B", "to": "D", "weight": 5 },
    { "from": "C", "to": "D", "weight": 8 },
    { "from": "C", "to": "E", "weight": 10 },
    { "from": "D", "to": "E", "weight": 2 },
    { "from": "D", "to": "F", "weight": 6 },
    { "from": "E", "to": "F", "weight": 3 }
  ],
  "note": "Exemple : le chemin A–B–D a pour longueur 2 et poids 4+5 = 9, tandis que A–C–B–D a pour longueur 3 mais poids 2+1+5 = 8 !"
}
:::

## Représentation en machine : Matrice vs Liste d’adjacence

| Critère | Matrice d’adjacence ($n \times n$) | Liste d’adjacence |
|---|---|---|
| **Espace mémoire** | $O(n^2)$ *(gaspille de la place si $m \ll n^2$)* | **$O(n + m)$** *(optimal pour graphes creux)* |
| **Tester si $(u,v) \in E$** | **$O(1)$** (accès direct $M[u][v]$) | $O(\deg(u))$ |
| **Parcourir tous les voisins de $u$** | $O(n)$ (parcourir toute la ligne) | **$O(\deg(u))$** |
| **Symétrie (non orienté)** | Matrice symétrique ($M[u][v] = M[v][u]$) | Chaque arête stockée dans les 2 listes |
| **Quand la choisir ?** | Graphe **dense** ($m \approx n^2$) ou requêtes fréquentes d’existence d’arête | Graphe **creux** ($m \ll n^2$, ex. réseaux routiers) : idéal pour Dijkstra ! |

:::source Support officiel · Cours 1 · Théorie des graphes (Diapos 7, 9, 10, 15, 21 & 24)
- assets/ro/cours/g1-p07-definition.webp | Diapo 7 : Définition formelle G = (V, E) et graphe de référence
- assets/ro/cours/g1-p09-degre.webp | Diapo 9 : Degrés des sommets et lemme des poignées de main ∑deg = 2m
- assets/ro/cours/g1-p10-oriente.webp | Diapo 10 : Graphes orientés, degrés sortant d⁺ et entrant d⁻
- assets/ro/cours/g1-p15-connexite.webp | Diapo 15 : Connexité et composantes connexes
- assets/ro/cours/g1-p21-matrice.webp | Diapo 21 : Matrice d’adjacence du graphe pondéré
- assets/ro/cours/g1-p24-matrice-vs-liste.webp | Diapo 24 : Comparatif des complexités : Matrice vs Liste d’adjacence
:::`,
    },
    {
      id: 'ch6-dijkstra',
      title: 'Relâchement et algorithme de Dijkstra (poids positifs)',
      content: String.raw`## L’essentiel

- **Principe d’optimalité** : tout sous-chemin d’un plus court chemin est lui-même un plus court chemin.
- **Deux tableaux gérés pour chaque sommet $v$** :
  - $\text{dist}[v]$ : meilleure distance provisoire connue depuis la source $s$ (initialisée à $0$ pour $s$, $+\infty$ ailleurs).
  - $\text{pred}[v]$ : prédécesseur de $v$ sur ce meilleur chemin (permet de reconstruire le chemin en remontant depuis la destination !).
- **L’opération élémentaire : le relâchement de l’arc $(u, v)$ de poids $w$** :
  $$\text{Si } \text{dist}[u] + w < \text{dist}[v] \implies \text{dist}[v] \leftarrow \text{dist}[u] + w \;\text{ et }\; \text{pred}[v] \leftarrow u$$
  *(Attention : inégalité **stricte** $<$ ! Si égalité ou si $\text{dist}[u] = \infty$, on ne met PAS à jour.)*

## Algorithme de Dijkstra : l’idée de la vague d’encre

Valable **uniquement lorsque tous les poids sont positifs ou nuls ($w \ge 0$)** :
1. Initialiser $\text{dist}[s] = 0$, $\text{dist}[v] = \infty$ ($v \neq s$), et l’ensemble des non traités $Q = V$.
2. Tant que $Q \neq \emptyset$ :
   - Extraire le sommet $u \in Q$ ayant la **plus petite distance provisoire $\text{dist}[u]$** : sa distance devient **définitive ($\checkmark$)**.
   - **Relâcher** chaque arête/arc sortant $(u, v)$ vers ses voisins $v \in Q$.

## Exécution complète sur le graphe du cours (source $A$)

:::ro-visual Arbre des plus courts chemins obtenu par Dijkstra depuis A (Cours 1 Diapo 42)
{
  "type": "graph",
  "title": "Résultat de Dijkstra depuis A · Arbre des plus courts chemins (en vert)",
  "directed": false,
  "width": 580,
  "height": 250,
  "nodes": [
    { "id": "A", "x": 85, "y": 125, "tone": "source", "badge": "d=0 ✓" },
    { "id": "B", "x": 215, "y": 55, "tone": "done", "badge": "d=3 ✓" },
    { "id": "C", "x": 215, "y": 195, "tone": "done", "badge": "d=2 ✓", "badgePos": "bottom" },
    { "id": "D", "x": 370, "y": 55, "tone": "done", "badge": "d=8 ✓" },
    { "id": "E", "x": 370, "y": 195, "tone": "done", "badge": "d=10 ✓", "badgePos": "bottom" },
    { "id": "F", "x": 500, "y": 125, "tone": "target", "badge": "d=13 ✓" }
  ],
  "edges": [
    { "from": "A", "to": "B", "weight": 4, "state": "rejected" },
    { "from": "A", "to": "C", "weight": 2, "state": "path" },
    { "from": "B", "to": "C", "weight": 1, "state": "path" },
    { "from": "B", "to": "D", "weight": 5, "state": "path" },
    { "from": "C", "to": "D", "weight": 8, "state": "rejected" },
    { "from": "C", "to": "E", "weight": 10, "state": "rejected" },
    { "from": "D", "to": "E", "weight": 2, "state": "path" },
    { "from": "D", "to": "F", "weight": 6, "state": "rejected" },
    { "from": "E", "to": "F", "weight": 3, "state": "path" }
  ],
  "note": "Plus court chemin de A à F : A → C → B → D → E → F de poids 2 + 1 + 5 + 2 + 3 = 13. L'arbre contient n − 1 = 5 arêtes."
}
:::

:::simplex Trace d’exécution de Dijkstra (source A)
| Étape | Traité | $A$ | $B$ | $C$ | $D$ | $E$ | $F$ |
|---:|---|---:|---:|---:|---:|---:|---:|
| $0$ | · | $0$ | $\infty$ | $\infty$ | $\infty$ | $\infty$ | $\infty$ |
| $1$ | $A$ | [ok]$0\checkmark$ | [upd]$4$ | [upd]$2$ | $\infty$ | $\infty$ | $\infty$ |
| $2$ | $C$ | $0\checkmark$ | [upd]$3$ | [ok]$2\checkmark$ | [upd]$10$ | [upd]$12$ | $\infty$ |
| $3$ | $B$ | $0\checkmark$ | [ok]$3\checkmark$ | $2\checkmark$ | [upd]$8$ | $12$ | $\infty$ |
| $4$ | $D$ | $0\checkmark$ | $3\checkmark$ | $2\checkmark$ | [ok]$8\checkmark$ | [upd]$10$ | [upd]$14$ |
| $5$ | $E$ | $0\checkmark$ | $3\checkmark$ | $2\checkmark$ | $8\checkmark$ | [ok]$10\checkmark$ | [upd]$13$ |
| $6$ | $F$ | $0\checkmark$ | $3\checkmark$ | $2\checkmark$ | $8\checkmark$ | $10\checkmark$ | [opt]$13\checkmark$ |

Ordre de traitement : **$A(0), C(2), B(3), D(8), E(10), F(13)$** · les distances définitives sont toujours **croissantes** !
:::

## Complexité et limite absolue (poids négatifs)

- **Complexité** :
  - Recherche linéaire du min dans un tableau : **$O(n^2)$** (bon pour graphes denses).
  - Avec **tas binaire (file de priorité)** et liste d’adjacence : **$O((n + m)\log n)$** (optimal pour graphes creux).
- **Pourquoi un seul poids négatif casse Dijkstra ?** Parce que Dijkstra **fige définitivement** un sommet dès qu’il est extrait ; un détour ultérieur empruntant un arc négatif ne pourra jamais corriger une distance déjà verrouillée !

:::source Support officiel · Cours 1 · Théorie des graphes (Diapos 30, 34, 42 & 43)
- assets/ro/cours/g1-p30-relachement.webp | Diapo 30 : L’opération fondamentale de relâchement d’un arc
- assets/ro/cours/g1-p34-dijkstra-algo.webp | Diapo 34 : Pseudo-code officiel de l’algorithme de Dijkstra
- assets/ro/cours/g1-p42-dijkstra-res.webp | Diapo 42 : Résultat final, reconstruction par pred et arbre des plus courts chemins
- assets/ro/cours/g1-p43-dijkstra-neg.webp | Diapo 43 : Contre-exemple : pourquoi les poids négatifs cassent Dijkstra
:::`,
    },
    {
      id: 'ch6-bellman-ford',
      title: 'Poids négatifs, cycles absorbants et algorithme de Bellman-Ford',
      content: String.raw`## L’essentiel

- Des **poids négatifs** apparaissent naturellement en économie (subventions, remises, arbitrage de devises) ou en énergie (descente qui recharge une batterie).
- **Cycle de poids négatif (cycle absorbant)** : circuit dont la somme des poids est **$< 0$** (ex. $X \to Y \to Z \to X$ de poids $1 - 3 + 1 = -1$). En tournant indéfiniment, le poids tend vers $-\infty$ : **aucun plus court chemin n’existe**.
- **Principe de Bellman-Ford** : au lieu de figer les sommets de façon gloutonne, on **relâche TOUS les arcs** du graphe pendant **$n - 1$ passes** (car tout chemin simple a au plus $n - 1$ arcs), puis on effectue une **$n$-ième passe de vérification** :
  - Si aucune distance ne diminue à la $n$-ième passe $\implies$ toutes les distances sont optimales !
  - Si au moins une distance diminue encore $\implies$ **un cycle de poids négatif accessible depuis $s$ est détecté** !

## Exemple du cours (Cours 1, Diapos 50–55) : Bellman-Ford avec arc négatif $-4$

:::ro-visual Exécution de Bellman-Ford depuis S (n = 5 sommets, 4 passes + 1 vérification)
{
  "type": "graph",
  "title": "Graphe orienté avec arc négatif B → C (−4) · Chemin optimal S → A → B → C → T (poids 7)",
  "directed": true,
  "width": 580,
  "height": 240,
  "nodes": [
    { "id": "S", "x": 70, "y": 120, "tone": "source", "badge": "d=0" },
    { "id": "A", "x": 205, "y": 55, "tone": "done", "badge": "d=2" },
    { "id": "B", "x": 205, "y": 190, "tone": "done", "badge": "d=5", "badgePos": "bottom" },
    { "id": "C", "x": 365, "y": 120, "tone": "done", "badge": "d=1" },
    { "id": "T", "x": 510, "y": 120, "tone": "target", "badge": "d=7" }
  ],
  "edges": [
    { "from": "S", "to": "A", "weight": 2, "state": "path" },
    { "from": "S", "to": "B", "weight": 7 },
    { "from": "S", "to": "C", "weight": 5 },
    { "from": "A", "to": "B", "weight": 3, "state": "path" },
    { "from": "B", "to": "C", "weight": -4, "state": "path" },
    { "from": "C", "to": "T", "weight": 6, "state": "path" }
  ],
  "note": "Malgré l'arc négatif B → C (−4), il n'y a pas de cycle négatif : la 5e passe ne modifie aucune distance et confirme dist[T] = 2 + 3 − 4 + 6 = 7."
}
:::

## Comparatif définitif : Dijkstra vs Bellman-Ford

| Critère | **Dijkstra** | **Bellman-Ford** |
|---|---|---|
| **Poids négatifs** | **Non** (peut donner un résultat faux) | **Oui** (tant qu’il n’y a pas de cycle négatif) |
| **Cycle de poids négatif** | Non détecté | **Détecté** à la $n$-ième passe |
| **Principe** | Glouton : fixe le sommet minimal à chaque étape | Relâche tous les arcs $n - 1$ fois |
| **Complexité** | **$O((n + m)\log n)$** (tas) ou $O(n^2)$ | **$O(n \times m)$** |
| **Quand l’utiliser ?** | Par défaut dès que tous les poids sont $\ge 0$ | Dès qu’au moins un poids peut être négatif |

:::exam Optimisation pratique à connaître
Si, lors d’une passe $k < n - 1$ de Bellman-Ford, **aucune distance ne change**, les passes suivantes ne changeront plus rien non plus : on peut **s’arrêter immédiatement** (arrêt anticipé) et conclure qu’il n’existe aucun cycle négatif !
:::

:::source Support officiel · Cours 1 · Théorie des graphes (Diapos 47, 49, 55 & 58)
- assets/ro/cours/g1-p47-cycle-neg.webp | Diapo 47 : Cycle de poids négatif (absorbant)
- assets/ro/cours/g1-p49-bf-algo.webp | Diapo 49 : Pseudo-code officiel de Bellman-Ford (n − 1 passes + vérification)
- assets/ro/cours/g1-p55-bf-res.webp | Diapo 55 : Passe 5 de vérification confirmant le chemin optimal S → A → B → C → T
- assets/ro/cours/g1-p58-comparatif.webp | Diapo 58 : Tableau comparatif Dijkstra vs Bellman-Ford
:::`,
    }
  ]
});
