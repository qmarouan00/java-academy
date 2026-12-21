window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch4',
  number: 4,
  title: 'Collections, Génériques et Streams',
  duration: '4 h 00',
  description: 'Approfondir les génériques et l’effacement de type, choisir la bonne collection, maîtriser Map, trier des objets, écrire des lambdas et construire des pipelines Stream avec Optional.',
  topics: [
    {
      id: 'ch4-generics-avances',
      title: 'Génériques avancés : bornes, wildcards et effacement de type',
      content: `## Du générique simple au générique borné

Un **paramètre de type** (\`<T>\`) rend une classe ou une méthode réutilisable tout en conservant la **vérification des types à la compilation**. Le compilateur insère les casts nécessaires : aucun coût à l’exécution, mais aucune information de type générique n’est conservée dans le bytecode.

\`\`\`java
public class Boite<T> {                 // classe générique
    private T contenu;
    public void deposer(T valeur) { contenu = valeur; }
    public T recuperer() { return contenu; }
}

static <T> T premier(List<T> liste) {   // méthode générique
    return liste.isEmpty() ? null : liste.get(0);
}
\`\`\`

### Bornes : restreindre ce que T peut être

Une **borne** (\`extends\`) limite les types acceptés et autorise l’appel des méthodes de la borne :

\`\`\`java
static <T extends Number & Comparable<T>> T maximum(List<T> valeurs) {
    T max = valeurs.get(0);
    for (T v : valeurs) if (v.compareTo(max) > 0) max = v;
    return max;
}
\`\`\`

- Une **seule classe** peut figurer dans la borne, et elle doit être **en premier** : \`<T extends Number & Comparable<T>>\`.
- Les interfaces suivantes sont séparées par \`&\`.
- \`<T extends Comparable<T>>\` est le schéma classique pour trier des éléments.
- \`<T extends Number>\` permet d’appeler \`doubleValue()\`, \`intValue()\`, etc.

## Wildcards : ? extends, ? super, ?

| Syntaxe | Signification | Lecture | Écriture | Règle |
|---|---|---|---|---|
| \`List<? extends Number>\` | liste de \`Number\` ou d’un sous-type | oui, en \`Number\` | **non** (sauf \`null\`) | Producteur |
| \`List<? super Integer>\` | liste d’\`Integer\` ou d’un super-type | seulement \`Object\` | oui, des \`Integer\` | Consommateur |
| \`List<?>\` | n’importe quelle liste | \`Object\` uniquement | non | lecture seule |

**PECS** : **P**roducer **E**xtends, **C**onsumer **S**uper. Une méthode qui **lit** une collection accepte \`? extends T\` ; une méthode qui **écrit** dedans accepte \`? super T\`.

\`\`\`java
static <T> void copier(List<? super T> dest, List<? extends T> src) {
    for (T element : src) dest.add(element);   // src lu, dest écrit
}
\`\`\`

\`copier\` accepte par exemple \`copier(List<Number>, List<Integer>)\` ou \`copier(List<Object>, List<String>)\`.

### Héritage et invariance

\`List<String>\` **n’est pas** un sous-type de \`List<Object>\` : les génériques sont **invariants**. C’est précisément le rôle des wildcards que de rétablir une forme de covariance (\`? extends\`) ou de contravariance (\`? super\`). Une classe générique peut elle-même hériter : \`class Dictionnaire<K, V> extends AbstractMap<K, V>\`, ou implémenter \`Comparable<MaClasse>\`.

## Effacement de type (type erasure)

\`\`\`diagram
Code source                 Bytecode après effacement
List<String>          ──▶   List
List<Integer>         ──▶   List
<T extends Number>    ──▶   Number
T (non borné)         ──▶   Object
\`\`\`

Conséquences directes :

- \`new T()\`, \`new T[10]\` et \`T.class\` sont **interdits** ;
- \`x instanceof List<String>\` ne compile pas (seul \`instanceof List<?>\` est permis) ;
- deux méthodes \`m(List<String>)\` et \`m(List<Integer>)\` ont la **même signature** après effacement : surcharge impossible ;
- les types primitifs ne peuvent pas être paramètres : \`List<int>\` est illégal, on utilise \`List<Integer>\` (autoboxing) ;
- des **méthodes bridge** synthétiques sont générées par le compilateur pour préserver le polymorphisme lors d’une redéfinition covariante.

:::exam À retenir
- \`<? extends T>\` : **lecture** ; \`<? super T>\` : **écriture** (PECS).
- Une borne multiple ne contient qu’**une classe**, placée en tête.
- Les génériques sont **effacés** à l’exécution : pas de \`new T()\`, pas de \`instanceof\` paramétré, pas de tableau générique.
- \`List<String>\` et \`List<Integer>\` sont **incompatibles** : l’invariance est la règle par défaut.
:::

:::piege Raw types et heap pollution
Utiliser un type brut (\`List liste = new ArrayList()\`) ou mélanger raw type et générique déclenche un avertissement **unchecked** et peut provoquer une **heap pollution** : la liste contient un objet d’un type inattendu, et le \`ClassCastException\` surgit plus tard, loin de la cause. N’utilisez les raw types que pour interagir avec du code ancien, et annotez les méthodes varargs génériques sûres avec \`@SafeVarargs\`.
:::`,
      examples: [
        {
          id: 'ch4-generics-bornes',
          title: 'Borne multiple et wildcards : maximum, moyenne et copie PECS',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class Main {
    static <T extends Number & Comparable<T>> T maximum(List<T> valeurs) {
        T meilleur = valeurs.get(0);
        for (T v : valeurs) {
            if (v.compareTo(meilleur) > 0) {
                meilleur = v;
            }
        }
        return meilleur;
    }

    static <T extends Number> double moyenne(List<T> valeurs) {
        double somme = 0;
        for (T v : valeurs) {
            somme += v.doubleValue();
        }
        return valeurs.isEmpty() ? 0 : somme / valeurs.size();
    }

    static <T> void copier(List<? super T> dest, List<? extends T> src) {
        for (T element : src) {
            dest.add(element);
        }
    }

    public static void main(String[] args) {
        List<Integer> entiers = List.of(12, 45, 7, 30);
        List<Double> reels = List.of(2.5, 9.1, 4.8);

        System.out.println("Max entiers : " + maximum(entiers));
        System.out.println("Max réels : " + maximum(reels));
        System.out.printf(Locale.ROOT, "Moyenne entiers : %.2f%n", moyenne(entiers));
        System.out.printf(Locale.ROOT, "Moyenne réels : %.2f%n", moyenne(reels));

        List<Number> destination = new ArrayList<>();
        copier(destination, entiers);
        copier(destination, reels);
        System.out.println("Copie : " + destination);
        System.out.println("Taille : " + destination.size());

        List<Object> objets = new ArrayList<>();
        copier(objets, List.of("Java", "Generics"));
        System.out.println("Objets : " + objets);
    }
}
`,
          expected: `Max entiers : 45
Max réels : 9.1
Moyenne entiers : 23.50
Moyenne réels : 5.47
Copie : [12, 45, 7, 30, 2.5, 9.1, 4.8]
Taille : 7
Objets : [Java, Generics]
`,
          note: '`maximum` exige `T extends Number & Comparable<T>` : on peut donc appeler à la fois `compareTo` et `doubleValue`. `copier` applique PECS : la source est un producteur (`? extends T`), la destination un consommateur (`? super T`).'
        }
      ]
    },
    {
      id: 'ch4-list-set-queue',
      title: 'Listes, ensembles et files : ArrayList, LinkedList, HashSet, TreeSet, ArrayDeque',
      content: `## La hiérarchie des collections

\`\`\`diagram
                    Iterable
                       │
                  Collection                     Map (clé → valeur, à part)
        ┌──────────────┼──────────────┐              ├── HashMap
        ▼              ▼              ▼              ├── LinkedHashMap
      List            Set           Queue            └── TreeMap
  (ordre, doublons) (uniques)    (FIFO / Deque)
        │              │              │
  ArrayList       HashSet        ArrayDeque
  LinkedList      LinkedHashSet  LinkedList
                  TreeSet        PriorityQueue
\`\`\`

\`List\` conserve un **ordre** et accepte les **doublons** ; \`Set\` interdit les doublons ; \`Queue\` et \`Deque\` gèrent une file ou une pile. \`Map\` ne fait pas partie de \`Collection\`.

## Comparatif de complexité

| Opération | \`ArrayList\` | \`LinkedList\` | \`HashSet\` | \`TreeSet\` | \`ArrayDeque\` |
|---|---|---|---|---|---|
| \`get(i)\` | **O(1)** | O(n) | — | — | — |
| \`add\` en fin | O(1) amorti | O(1) | O(1) moyen | O(log n) | O(1) amorti |
| \`add\` au début | O(n) | **O(1)** | — | — | **O(1)** |
| \`remove(i)\` | O(n) | O(n) | — | — | — |
| \`contains\` | O(n) | O(n) | **O(1) moyen** | O(log n) | O(n) |
| Ordre d’itération | index | insertion | **non garanti** | **trié** | FIFO ou LIFO |

\`ArrayList\` est un tableau redimensionnable : idéal pour l’accès par indice et le parcours. \`LinkedList\` est une liste doublement chaînée : intéressante pour insérer/supprimer aux extrémités, mais lente en accès aléatoire (et gourmande en mémoire). En pratique, on préfère souvent \`ArrayDeque\` à \`LinkedList\` comme file ou pile.

## Set : l’unicité avant tout

- \`HashSet\` : hachage, ordre **non garanti**, \`add\`/\`contains\` en O(1) moyen.
- \`LinkedHashSet\` : ordre d’**insertion** conservé.
- \`TreeSet\` : **trié** selon l’ordre naturel (\`Comparable\`) ou un \`Comparator\` fourni au constructeur ; opérations en O(log n). \`TreeSet\` refuse \`null\`.

L’unicité repose sur \`equals()\` et \`hashCode()\` pour \`HashSet\`, sur \`compareTo\`/\`compare\` pour \`TreeSet\`. Deux objets « égaux » mais avec un \`hashCode\` différent créent deux entrées distinctes.

## Queue et Deque : files et piles

\`ArrayDeque\` implémente \`Deque\` et sert aussi bien de **file FIFO** que de **pile LIFO** :

| Besoin | Méthode | Comportement si vide |
|---|---|---|
| Ajouter en queue | \`offer(e)\` / \`add(e)\` | \`false\` / exception |
| Retirer en tête | \`poll()\` / \`remove()\` | \`null\` / exception |
| Consulter la tête | \`peek()\` / \`element()\` | \`null\` / exception |
| Empiler | \`push(e)\` | ajoute en tête |
| Dépiler | \`pop()\` | retire en tête, exception si vide |

Les variantes \`offer/poll/peek\` renvoient une valeur sentinelle ; les variantes \`add/remove/element\` lèvent une exception. \`ArrayDeque\` n’accepte **pas** \`null\`.

## Choisir la bonne structure

| Besoin | Structure recommandée |
|---|---|
| Liste ordonnée avec accès par indice | \`ArrayList\` |
| File FIFO ou pile LIFO | \`ArrayDeque\` |
| Unicité rapide, ordre indifférent | \`HashSet\` |
| Unicité avec ordre d’insertion | \`LinkedHashSet\` |
| Unicité triée, requêtes par plage | \`TreeSet\` |
| File de priorité | \`PriorityQueue\` |

:::exam À retenir
- \`ArrayList\` : accès **O(1)**, insertion au milieu **O(n)**.
- \`HashSet\` : \`contains\` en **O(1) moyen**, ordre **non garanti** ; \`TreeSet\` : **O(log n)**, trié.
- \`ArrayDeque\` est la structure de référence pour une **file** ou une **pile** (plus rapide que \`LinkedList\`).
- \`List.of(...)\` crée une liste **immuable** : \`add\`, \`set\` et \`remove\` lèvent \`UnsupportedOperationException\`.
- Un itérateur invalide après modification structurelle lève \`ConcurrentModificationException\`.
:::

:::piege remove ambigu et modification pendant le parcours
Sur une \`List<Integer>\`, \`list.remove(2)\` supprime l’élément d’**indice 2**, pas la valeur 2 : utilisez \`list.remove(Integer.valueOf(2))\`. Et ne modifiez **jamais** une collection pendant un \`for-each\` : cela lève \`ConcurrentModificationException\`. Passez par \`Iterator.remove()\` ou \`removeIf(...)\`.
:::`,
      examples: [
        {
          id: 'ch4-list-set-deque',
          title: 'ArrayList, TreeSet et ArrayDeque : opérations et parcours',
          code: `import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

public class Main {
    public static void main(String[] args) {
        List<String> liste = new ArrayList<>(List.of("B", "A", "C"));
        liste.add("D");
        liste.add(1, "A");
        System.out.println("Liste : " + liste + " taille=" + liste.size());
        System.out.println("Index de C : " + liste.indexOf("C"));
        liste.remove("A");
        System.out.println("Après remove(A) : " + liste);

        Set<String> ensemble = new TreeSet<>(List.of("Zèbre", "Avion", "Moto", "Avion"));
        System.out.println("TreeSet : " + ensemble + " taille=" + ensemble.size());

        Deque<Integer> file = new ArrayDeque<>();
        file.offer(10);
        file.offer(20);
        file.offer(30);
        System.out.println("File : " + file);
        System.out.println("poll=" + file.poll() + " peek=" + file.peek() + " reste=" + file);
        file.push(5);
        file.push(1);
        System.out.println("Pile : " + file + " pop=" + file.pop());

        Iterator<String> it = liste.iterator();
        StringBuilder sb = new StringBuilder();
        while (it.hasNext()) {
            if (sb.length() > 0) {
                sb.append("-");
            }
            sb.append(it.next());
        }
        System.out.println("Parcours : " + sb);
    }
}
`,
          expected: `Liste : [B, A, A, C, D] taille=5
Index de C : 3
Après remove(A) : [B, A, C, D]
TreeSet : [Avion, Moto, Zèbre] taille=3
File : [10, 20, 30]
poll=10 peek=20 reste=[20, 30]
Pile : [1, 5, 20, 30] pop=1
Parcours : B-A-C-D
`,
          note: '`remove("A")` supprime la **première** occurrence seulement. `TreeSet` élimine le doublon « Avion » et trie. `ArrayDeque` se comporte en file avec `offer/poll`, puis en pile avec `push/pop` (ajout et retrait en tête).'
        }
      ]
    },
    {
      id: 'ch4-map',
      title: 'Map en profondeur : HashMap, LinkedHashMap, TreeMap et contrat equals/hashCode',
      content: `## Une Map associe des clés uniques à des valeurs

\`Map<K, V>\` n’hérite **pas** de \`Collection\` : c’est une structure à part, vue comme un ensemble d’entrées \`Map.Entry<K, V>\`. Les clés sont **uniques** ; \`put\` sur une clé existante **remplace** la valeur et renvoie l’ancienne.

\`\`\`diagram
put("clé", valeur)
      │
      ▼
 hashCode("clé") ──▶ index du bucket ──▶ liste / arbre d'entrées
                                              │
                                    equals(clé, cléExistante) ?
                                       oui → remplace la valeur
                                       non → ajoute une entrée
\`\`\`

## HashMap : hachage, buckets et tree bins

\`HashMap\` calcule \`hashCode()\`, le mélange (*spread*) puis choisit un **bucket** dans un tableau interne. En cas de collision, les entrées sont chaînées ; depuis **Java 8**, si un bucket dépasse **8** entrées (et que la table a au moins **64** cases), la liste est convertie en **arbre rouge-noir** (*tree bin*), ce qui ramène la recherche de O(n) à O(log n) dans ce bucket. Le facteur de charge par défaut est **0,75** : au-delà, la table **double** de taille et les entrées sont redistribuées.

## Trois implémentations, trois ordres

| Implémentation | Ordre d’itération | Complexité | \`null\` | Usage |
|---|---|---|---|---|
| \`HashMap\` | **non garanti** | O(1) moyen | 1 clé \`null\`, valeurs \`null\` | cas général, performance |
| \`LinkedHashMap\` | **insertion** (ou accès) | O(1) moyen | idem | sortie reproductible, cache LRU |
| \`TreeMap\` | **trié par clés** | O(log n) | **pas de clé \`null\`**, valeurs \`null\` | parcours ordonné, plages |

\`LinkedHashMap\` conserve l’ordre d’insertion ; son constructeur \`(capacity, loadFactor, accessOrder=true)\` permet un ordre d’**accès**, base d’un cache LRU. \`TreeMap\` s’appuie sur \`Comparable\` ou un \`Comparator\`.

## Méthodes essentielles

| Méthode | Effet |
|---|---|
| \`put(k, v)\` | insère ou remplace, renvoie l’ancienne valeur |
| \`get(k)\` | valeur ou \`null\` |
| \`getOrDefault(k, d)\` | valeur ou \`d\` |
| \`putIfAbsent(k, v)\` | insère seulement si absente ou \`null\` |
| \`computeIfAbsent(k, f)\` | calcule et insère si absente |
| \`compute(k, f)\` | recalcule à partir de la valeur courante (ou \`null\`) |
| \`merge(k, v, f)\` | insère \`v\` ou fusionne avec l’ancienne valeur |
| \`remove(k)\`, \`containsKey\`, \`containsValue\` | suppression et tests |
| \`keySet()\`, \`values()\`, \`entrySet()\` | vues de parcours |

\`\`\`java
stock.merge(produit, 1, Integer::sum);                 // compteur
stock.computeIfAbsent(client, k -> new ArrayList<>()).add(commande);
stock.compute(prix, (k, v) -> v == null ? 0 : v + 10);
\`\`\`

## Parcours

\`\`\`java
for (Map.Entry<String, Integer> e : map.entrySet()) {
    System.out.println(e.getKey() + " → " + e.getValue());
}
map.forEach((cle, valeur) -> System.out.println(cle + "=" + valeur));
\`\`\`

\`entrySet()\` est le parcours le plus efficace lorsqu’on a besoin de la clé **et** de la valeur. \`keySet()\` et \`values()\` sont des **vues** : les modifier modifie la map.

## Le contrat equals / hashCode

Pour qu’une clé personnalisée fonctionne dans \`HashMap\`/\`HashSet\` :

1. \`equals\` doit être **réflexive**, **symétrique**, **transitive**, **cohérente** et renvoyer \`false\` pour \`null\`.
2. \`hashCode\` doit renvoyer la **même valeur** pour deux objets égaux.
3. Si \`equals\` est redéfini, \`hashCode\` **doit** l’être aussi.

Sans redéfinition, deux objets distincts possèdent deux hachages distincts : \`get(new Cle(1, 2))\` ne retrouve pas l’entrée insérée avec un autre objet de mêmes valeurs.

:::exam À retenir
- \`HashMap\` : ordre **non garanti** ; \`LinkedHashMap\` : ordre d’**insertion** ; \`TreeMap\` : ordre **trié**.
- \`TreeMap\` n’accepte **pas** de clé \`null\` ; \`HashMap\` accepte une clé \`null\`.
- \`put\` renvoie l’**ancienne** valeur (ou \`null\`).
- \`computeIfAbsent\` est idéal pour initialiser une liste ; \`merge\` pour compter.
- \`equals\` **et** \`hashCode\` doivent être cohérents pour toute clé de \`HashMap\`/\`HashSet\`.
:::

:::piege Modifier une clé après insertion
Si une clé mutable change après avoir été insérée, son \`hashCode\` change : l’entrée devient **introuvable** dans le bucket d’origine. Utilisez des clés **immuables** (\`String\`, \`Integer\`, \`record\`) ou ne modifiez jamais les champs participant à \`equals\`/\`hashCode\`.
:::`,
      examples: [
        {
          id: 'ch4-map-demo',
          title: 'Clé sans puis avec equals/hashCode, et opérations compute/merge',
          code: `import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;

public class Main {
    static class PointSans {
        final int x, y;
        PointSans(int x, int y) { this.x = x; this.y = y; }
    }

    static class PointAvec {
        final int x, y;
        PointAvec(int x, int y) { this.x = x; this.y = y; }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof PointAvec)) return false;
            PointAvec p = (PointAvec) o;
            return x == p.x && y == p.y;
        }

        @Override
        public int hashCode() { return Objects.hash(x, y); }

        @Override
        public String toString() { return "(" + x + "," + y + ")"; }
    }

    public static void main(String[] args) {
        Map<PointSans, String> sans = new LinkedHashMap<>();
        sans.put(new PointSans(1, 2), "origine");
        System.out.println("Sans equals/hashCode :");
        System.out.println("  taille = " + sans.size());
        System.out.println("  recherche (1,2) = " + sans.get(new PointSans(1, 2)));
        System.out.println("  containsKey = " + sans.containsKey(new PointSans(1, 2)));

        Map<PointAvec, String> avec = new LinkedHashMap<>();
        avec.put(new PointAvec(1, 2), "origine");
        avec.put(new PointAvec(1, 2), "duplicata");
        System.out.println("Avec equals/hashCode :");
        System.out.println("  taille = " + avec.size());
        System.out.println("  recherche (1,2) = " + avec.get(new PointAvec(1, 2)));
        System.out.println("  contenu = " + avec);

        Map<String, Integer> stock = new LinkedHashMap<>();
        stock.put("clavier", 5);
        stock.put("souris", 3);
        stock.computeIfAbsent("ecran", k -> 0);
        stock.merge("clavier", 4, Integer::sum);
        stock.putIfAbsent("souris", 99);
        stock.compute("souris", (k, v) -> v == null ? 0 : v + 2);
        System.out.println("Stock : " + stock);
        System.out.println("Total : " + stock.values().stream().mapToInt(Integer::intValue).sum());
        System.out.println("Clés triées : " + new TreeMap<>(stock).keySet());
        for (Map.Entry<String, Integer> e : stock.entrySet()) {
            System.out.println("  " + e.getKey() + " -> " + e.getValue());
        }
    }
}
`,
          expected: `Sans equals/hashCode :
  taille = 1
  recherche (1,2) = null
  containsKey = false
Avec equals/hashCode :
  taille = 1
  recherche (1,2) = duplicata
  contenu = {(1,2)=duplicata}
Stock : {clavier=9, souris=5, ecran=0}
Total : 14
Clés triées : [clavier, ecran, souris]
  clavier -> 9
  souris -> 5
  ecran -> 0
`,
          note: 'Sans `equals`/`hashCode`, la seconde recherche utilise un objet différent : elle échoue (`null`, `false`). Avec le contrat respecté, le second `put` **remplace** la valeur et la recherche aboutit. `merge` additionne, `computeIfAbsent` initialise, `compute` transforme la valeur existante.'
        }
      ]
    },
    {
      id: 'ch4-comparable-comparator',
      title: 'Trier des objets : Comparable, Comparator et références de méthodes',
      content: `## Deux façons d’ordonner des objets

\`\`\`java
public interface Comparable<T> { int compareTo(T autre); }   // ordre NATUREL, dans la classe
public interface Comparator<T> { int compare(T a, T b); }    // ordre EXTERNE, objet séparé
\`\`\`

\`Comparable\` est implémenté **par la classe elle-même** : il n’existe qu’un seul ordre naturel. \`Comparator\` est un objet à part : on peut en définir autant que nécessaire (par nom, par note, par âge…) sans toucher à la classe.

## Le contrat de compareTo

\`a.compareTo(b)\` doit renvoyer :

- un entier **négatif** si \`a < b\` ;
- **zéro** si \`a\` et \`b\` sont équivalents pour l’ordre ;
- un entier **positif** si \`a > b\`.

Le contrat exige l’**antisymétrie** (\`sgn(a.compareTo(b)) == -sgn(b.compareTo(a))\`), la **transitivité**, et une **cohérence avec equals** fortement recommandée : idéalement \`a.compareTo(b) == 0\` si et seulement si \`a.equals(b)\`. Sinon, \`TreeSet\`/\`TreeMap\` considèrent deux éléments comme doublons alors que \`equals\` les distingue.

\`\`\`java
@Override
public int compareTo(Etudiant autre) {
    return this.nom.compareTo(autre.nom);   // jamais this.note - autre.note !
}
\`\`\`

## Comparator : les fabriques statiques

| Méthode | Rôle |
|---|---|
| \`Comparator.comparing(f)\` | compare selon une clé \`Comparable\` |
| \`Comparator.comparingInt(f)\` | clé \`int\` (aussi \`comparingLong\`, \`comparingDouble\`) |
| \`thenComparing(f)\` | critère secondaire en cas d’égalité |
| \`reversed()\` | inverse l’ordre courant |
| \`naturalOrder()\` / \`reverseOrder()\` | ordre naturel croissant / décroissant |
| \`nullsFirst(c)\` / \`nullsLast(c)\` | place les \`null\` en tête / en queue |
| \`comparing(f, c)\` | clé + comparateur de clé |

\`\`\`java
Comparator<Etudiant> parNote = Comparator
        .comparingInt(Etudiant::note)
        .reversed()
        .thenComparing(Etudiant::nom);
\`\`\`

Attention à l’ordre des appels : \`comparingInt(...).reversed().thenComparing(...)\` inverse **seulement** le premier critère ; \`thenComparing(...).reversed()\` inverserait **tout** le comparateur.

## Trier une liste

\`\`\`java
liste.sort(Comparator.naturalOrder());       // Java 8+, modifie la liste en place
Collections.sort(liste);                      // équivalent historique
Collections.sort(liste, Comparator.reverseOrder());
liste.sort(null);                             // ordre naturel
\`\`\`

\`List.sort\` et \`Collections.sort\` trient **en place** (le tableau sous-jacent) et renvoient \`void\`. Pour un stream : \`stream.sorted()\` ou \`stream.sorted(comparator)\` produit un **nouveau** stream trié. \`Arrays.sort\` trie un tableau.

## record et ordre naturel

Un \`record\` peut implémenter \`Comparable\` et fournir ses accesseurs sans préfixe \`get\` :

\`\`\`java
record Etudiant(String nom, int note) implements Comparable<Etudiant> {
    @Override public int compareTo(Etudiant autre) {
        return nom.compareTo(autre.nom);
    }
}
\`\`\`

:::exam À retenir
- \`Comparable\` = **un** ordre naturel, méthode \`compareTo\` ; \`Comparator\` = ordres externes, méthode \`compare\`.
- Le signe du résultat compte, pas sa valeur absolue.
- \`thenComparing\` ne s’applique qu’en cas d’**égalité** du critère précédent.
- \`reversed()\` s’applique à tout le comparateur construit **jusqu’ici**.
- \`TreeSet\` et \`TreeMap\` utilisent \`compareTo\`/\`compare\`, pas \`equals\`, pour détecter les doublons.
:::

:::piege Soustraction et comparateurs incohérents
\`return a - b;\` déborde pour de grands \`int\` (\`Integer.MIN_VALUE - 1\`) et peut inverser le résultat. Utilisez \`Integer.compare(a, b)\` ou \`Comparator.comparingInt\`. Un comparateur qui renvoie \`0\` pour des objets non égaux fera disparaître des éléments d’un \`TreeSet\`.
:::`,
      examples: [
        {
          id: 'ch4-tri-etudiants',
          title: 'Trier des étudiants par nom, note puis âge',
          code: `import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class Main {
    record Etudiant(String nom, int note, int age) implements Comparable<Etudiant> {
        @Override
        public int compareTo(Etudiant autre) {
            return nom.compareTo(autre.nom);
        }
    }

    static List<String> noms(List<Etudiant> liste) {
        List<String> resultat = new ArrayList<>();
        for (Etudiant e : liste) {
            resultat.add(e.nom() + "(" + e.note() + ")");
        }
        return resultat;
    }

    public static void main(String[] args) {
        List<Etudiant> etudiants = new ArrayList<>(List.of(
            new Etudiant("Salma", 16, 21),
            new Etudiant("Omar", 12, 23),
            new Etudiant("Amina", 16, 20),
            new Etudiant("Yassine", 12, 22)
        ));

        List<Etudiant> parNom = new ArrayList<>(etudiants);
        parNom.sort(Comparator.naturalOrder());
        System.out.println("Ordre naturel (nom) : " + noms(parNom));

        List<Etudiant> parNote = new ArrayList<>(etudiants);
        parNote.sort(Comparator.comparingInt(Etudiant::note).reversed()
                .thenComparing(Etudiant::nom));
        System.out.println("Note décroissante puis nom : " + noms(parNote));

        List<Etudiant> parAge = new ArrayList<>(etudiants);
        parAge.sort(Comparator.comparingInt(Etudiant::age)
                .thenComparing(Etudiant::nom));
        System.out.println("Âge croissant puis nom : " + noms(parAge));

        etudiants.sort(Comparator.comparing(Etudiant::nom, Comparator.reverseOrder()));
        System.out.println("Nom décroissant : " + noms(etudiants));
    }
}
`,
          expected: `Ordre naturel (nom) : [Amina(16), Omar(12), Salma(16), Yassine(12)]
Note décroissante puis nom : [Amina(16), Salma(16), Omar(12), Yassine(12)]
Âge croissant puis nom : [Amina(16), Salma(16), Yassine(12), Omar(12)]
Nom décroissant : [Yassine(12), Salma(16), Omar(12), Amina(16)]
`,
          note: '`Comparable` fournit l’ordre naturel alphabétique. Les `Comparator` externes combinent plusieurs critères : note décroissante puis nom, âge croissant puis nom. `Comparator.comparing(clé, Comparator.reverseOrder())` inverse uniquement la clé.'
        }
      ]
    },
    {
      id: 'ch4-lambdas',
      title: 'Lambdas et interfaces fonctionnelles',
      content: `## Syntaxe d’une lambda

Une **expression lambda** est une fonction anonyme qui implémente une **interface fonctionnelle** :

\`\`\`java
(a, b) -> a + b                 // expression, type inféré
x -> x * 2                      // un paramètre sans parenthèses
() -> 42                        // aucun paramètre
(String s) -> s.length()        // type explicite
(a, b) -> {                     // bloc avec return
    int somme = a + b;
    return somme;
}
\`\`\`

Une lambda n’a **pas de type propre** : son type est celui de l’interface cible (**target typing**). La même lambda peut donc être un \`Function<Integer, Integer>\` ou un \`IntUnaryOperator\` selon le contexte.

## Capture de variables

Une lambda capture les variables locales de l’environnement, mais seulement si elles sont **effectivement finales** (jamais réaffectées) :

\`\`\`java
int seuil = 10;                  // effectivement final
Predicate<Integer> grand = n -> n > seuil;   // OK
// seuil = 20;                  // interdit si seuil est capturé
\`\`\`

Les **champs** d’instance et les variables **statiques** peuvent, eux, être modifiés. Dans une lambda, \`this\` désigne l’instance englobante (contrairement à une classe anonyme, où \`this\` désigne l’objet anonyme).

## @FunctionalInterface

Une interface fonctionnelle possède **exactement une méthode abstraite** (les méthodes \`default\` et \`static\` ne comptent pas). L’annotation \`@FunctionalInterface\` fait vérifier cette règle par le compilateur, sans effet à l’exécution.

## Les interfaces du paquet java.util.function

| Interface | Méthode | Signature | Exemple |
|---|---|---|---|
| \`Function<T, R>\` | \`apply\` | \`R apply(T t)\` | \`String::length\` |
| \`BiFunction<T, U, R>\` | \`apply\` | \`R apply(T t, U u)\` | \`(a, b) -> a + b\` |
| \`UnaryOperator<T>\` | \`apply\` | \`T apply(T t)\` | \`s -> s.trim()\` |
| \`BinaryOperator<T>\` | \`apply\` | \`T apply(T a, T b)\` | \`Integer::sum\` |
| \`Predicate<T>\` | \`test\` | \`boolean test(T t)\` | \`s -> !s.isEmpty()\` |
| \`BiPredicate<T, U>\` | \`test\` | \`boolean test(T t, U u)\` | \`(s, n) -> s.length() == n\` |
| \`Consumer<T>\` | \`accept\` | \`void accept(T t)\` | \`System.out::println\` |
| \`Supplier<T>\` | \`get\` | \`T get()\` | \`() -> "défaut"\` |

Des variantes **primitives** évitent l’autoboxing : \`IntPredicate\`, \`IntUnaryOperator\`, \`IntBinaryOperator\`, \`ToIntFunction<T>\`, \`IntFunction<R>\`, \`IntSupplier\`, \`ObjIntConsumer<T>\`, etc.

## Composition

\`\`\`java
Function<Integer, Integer> doubler = x -> x * 2;
Function<Integer, Integer> plusUn = x -> x + 1;
doubler.andThen(plusUn).apply(5);   // 11  : d'abord doubler, puis +1
doubler.compose(plusUn).apply(5);   // 12  : d'abord +1, puis doubler

Predicate<String> vide = String::isEmpty;
Predicate<String> court = s -> s.length() < 3;
vide.negate().and(court).test("ab");        // true
Predicate.not(String::isBlank);             // Java 11+
\`\`\`

## Références de méthodes

| Forme | Exemple | Équivalent lambda |
|---|---|---|
| Méthode statique | \`Integer::parseInt\` | \`s -> Integer.parseInt(s)\` |
| Méthode d’instance sur un objet | \`System.out::println\` | \`x -> System.out.println(x)\` |
| Méthode d’instance sur le paramètre | \`String::toUpperCase\` | \`s -> s.toUpperCase()\` |
| Constructeur | \`StringBuilder::new\` | \`() -> new StringBuilder()\` |
| Constructeur avec argument | \`ArrayList::new\` | \`n -> new ArrayList<>(n)\` |

:::exam À retenir
- Une lambda implémente une **interface fonctionnelle** : une seule méthode abstraite.
- \`andThen\` enchaîne dans l’ordre d’écriture ; \`compose\` applique d’abord l’argument.
- Une variable locale capturée doit être **effectivement finale**.
- \`Predicate\` renvoie \`boolean\`, \`Consumer\` ne renvoie rien, \`Supplier\` ne prend rien, \`Function\` transforme.
- Les variantes primitives (\`IntUnaryOperator\`…) évitent le coût de l’autoboxing.
:::

:::piege Lambdas et exceptions vérifiées
Une lambda ne peut pas propager une exception vérifiée qui n’est pas déclarée par la méthode de l’interface. Pour un traitement d’E/S dans un \`forEach\`, encapsulez l’appel dans un \`try/catch\` ou écrivez une méthode utilitaire. De même, une lambda qui modifie une variable locale ne compile pas : utilisez un tableau d’un élément ou un \`AtomicInteger\`.
:::`,
      examples: [
        {
          id: 'ch4-lambda-demo',
          title: 'Chaîner Predicate, Function et Consumer avec des références de méthodes',
          code: `import java.util.List;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.function.Supplier;

public class Main {
    static String formater(String texte) {
        return texte.trim().toUpperCase();
    }

    public static void main(String[] args) {
        List<String> mots = List.of("  java ", "stream", "", "lambda", "  api  ");

        Predicate<String> nonVide = s -> !s.isBlank();
        Predicate<String> court = s -> s.trim().length() <= 4;
        Predicate<String> valide = nonVide.and(court.negate().or(s -> s.contains("a")));

        Function<String, String> nettoyer = String::trim;
        Function<String, String> majuscules = String::toUpperCase;
        Function<String, String> pipeline = nettoyer.andThen(majuscules).andThen(s -> s + "!");

        Consumer<String> afficher = s -> System.out.println("  " + s);
        Supplier<String> separateur = () -> "-".repeat(20);

        System.out.println(separateur.get());
        for (String mot : mots) {
            if (valide.test(mot)) {
                afficher.accept(pipeline.apply(mot));
            }
        }

        System.out.println("Méthode statique : " + Main.formater("  generics  "));
        Function<Integer, String> nombre = String::valueOf;
        System.out.println("Référence String::valueOf : " + nombre.apply(42));
        Supplier<StringBuilder> fabrique = StringBuilder::new;
        System.out.println("Référence constructeur : " + fabrique.get().append("ok"));
        System.out.println("andThen : " + nettoyer.andThen(majuscules).apply("  test  "));
    }
}
`,
          expected: `--------------------
  JAVA!
  STREAM!
  LAMBDA!
  API!
Méthode statique : GENERICS
Référence String::valueOf : 42
Référence constructeur : ok
andThen : TEST
`,
          note: '`court.negate()` inverse un prédicat, `or` combine deux conditions. `andThen` enchaîne nettoyage, majuscules puis suffixe. `String::trim`, `String::toUpperCase`, `String::valueOf` et `StringBuilder::new` illustrent les quatre formes de références de méthodes.'
        }
      ]
    },
    {
      id: 'ch4-streams',
      title: 'Stream API et Optional : traiter les données en pipeline',
      content: `## Stream vs collection

Une \`Collection\` **stocke** des éléments ; un \`Stream\` **décrit un traitement** et ne stocke rien. Un stream :

- ne modifie **jamais** la source ;
- est **paresseux** : les opérations intermédiaires ne s’exécutent qu’au déclenchement d’une opération terminale ;
- ne peut être **consommé qu’une seule fois** (sinon \`IllegalStateException\`).

\`\`\`diagram
Source            Opérations intermédiaires (lazy)              Terminal
List/Array  ──▶  filter ─▶ map ─▶ sorted ─▶ limit  ──▶  collect / count / forEach
                 (rien ne s'exécute avant l'opération terminale)
\`\`\`

\`\`\`java
List<String> resultat = noms.stream()
        .filter(n -> n.length() > 3)
        .map(String::toUpperCase)
        .sorted()
        .collect(Collectors.toList());
\`\`\`

## Opérations intermédiaires et terminales

| Intermédiaires (retournent un Stream) | Terminales (produisent un résultat) |
|---|---|
| \`filter\`, \`map\`, \`flatMap\` | \`collect\`, \`count\`, \`reduce\` |
| \`distinct\`, \`sorted\`, \`limit\`, \`skip\` | \`forEach\`, \`toArray\` |
| \`peek\` (débogage), \`mapToInt\` | \`anyMatch\`, \`allMatch\`, \`noneMatch\` |
| \`takeWhile\`, \`dropWhile\` (Java 9+) | \`findFirst\`, \`findAny\`, \`min\`, \`max\` |

\`flatMap\` « aplatit » une structure imbriquée : \`Stream<List<String>>\` devient \`Stream<String>\`.

## Collectors essentiels

| Collector | Résultat |
|---|---|
| \`toList()\`, \`toSet()\` | liste / ensemble |
| \`joining(", ")\` | chaîne concaténée |
| \`counting()\` | nombre d’éléments |
| \`summingInt(f)\`, \`averagingDouble(f)\` | somme / moyenne |
| \`groupingBy(f)\` | \`Map<K, List<T>>\` |
| \`groupingBy(f, downstream)\` | agrégat par groupe |
| \`partitioningBy(p)\` | \`Map<Boolean, List<T>>\` |
| \`toMap(k, v)\` | \`Map<K, V>\` (attention aux doublons) |

\`\`\`java
Map<String, Long> parVille = clients.stream()
        .collect(Collectors.groupingBy(Client::ville, Collectors.counting()));
\`\`\`

Pour un ordre **déterministe**, fournissez \`TreeMap::new\` comme fabrique : \`groupingBy(f, TreeMap::new, counting())\`, ou triez les clés avant l’affichage. \`toMap\` lève \`IllegalStateException\` en cas de clé dupliquée, sauf si vous fournissez une fonction de fusion.

## Streams primitifs

\`mapToInt\`, \`mapToLong\`, \`mapToDouble\` produisent un \`IntStream\`/\`LongStream\`/\`DoubleStream\` qui évite l’autoboxing et offre \`sum()\`, \`average()\`, \`min()\`, \`max()\`, \`summaryStatistics()\`.

\`\`\`java
IntSummaryStatistics stats = ventes.stream().mapToInt(Vente::quantite).summaryStatistics();
System.out.println(stats.getCount() + " / " + stats.getSum() + " / " + stats.getAverage());
IntStream.rangeClosed(1, 5).sum();   // 15
\`\`\`

## Optional : absence explicite

\`Optional<T>\` représente une valeur **présente ou absente**, ce qui évite de renvoyer \`null\` implicitement.

| Méthode | Rôle |
|---|---|
| \`Optional.of(v)\` | valeur non nulle (sinon \`NullPointerException\`) |
| \`Optional.ofNullable(v)\` | valeur ou vide |
| \`Optional.empty()\` | vide |
| \`orElse(d)\` | valeur ou défaut **évalué immédiatement** |
| \`orElseGet(s)\` | valeur ou défaut **calculé à la demande** |
| \`orElseThrow()\` | valeur ou exception |
| \`map\`, \`flatMap\`, \`filter\` | transformation conditionnelle |
| \`ifPresent\`, \`ifPresentOrElse\` | action si présente (ou sinon) |
| \`isPresent\`, \`isEmpty\` | tests |

\`\`\`java
String ville = Optional.ofNullable(client)
        .map(Client::adresse)
        .map(Adresse::ville)
        .orElse("inconnue");
\`\`\`

## Parallélisme et pièges

\`parallelStream()\` découpe le travail sur le \`ForkJoinPool\` commun. À réserver aux traitements **volumineux**, **CPU**, sans état partagé mutable : pour de petites collections, le surcoût est supérieur au gain. L’ordre n’est pas garanti avec \`forEach\` en parallèle ; utilisez \`forEachOrdered\`.

:::exam À retenir
- Un stream est **paresseux** et **à usage unique** ; seule l’opération terminale déclenche le calcul.
- \`map\` transforme 1→1, \`flatMap\` transforme 1→n.
- \`groupingBy\` + \`counting\` compte par groupe ; \`partitioningBy\` sépare selon un booléen.
- \`orElse\` évalue toujours son argument ; \`orElseGet\` seulement si nécessaire.
- \`average()\` renvoie un \`OptionalDouble\`, pas un \`double\`.
:::

:::piege Ne réutilisez jamais un stream
Un stream consommé ne peut pas être rejoué : \`Stream<String> s = list.stream(); s.count(); s.count();\` lève \`IllegalStateException\`. Reconstruisez un stream à partir de la source. De même, \`peek\` ne sert qu’au débogage : sans opération terminale, rien ne s’exécute.
:::`,
      examples: [
        {
          id: 'ch4-streams-demo',
          title: 'Pipeline de commandes : groupingBy, joining, reduce et Optional',
          code: `import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class Main {
    record Commande(String client, String produit, int quantite, double prix) {
        double total() { return quantite * prix; }
    }

    public static void main(String[] args) {
        List<Commande> commandes = List.of(
            new Commande("Amina", "clavier", 2, 25.0),
            new Commande("Omar", "souris", 1, 15.5),
            new Commande("Amina", "ecran", 1, 120.0),
            new Commande("Salma", "clavier", 3, 25.0),
            new Commande("Omar", "clavier", 1, 25.0)
        );

        Map<String, Long> parClient = commandes.stream()
            .collect(Collectors.groupingBy(Commande::client, TreeMap::new, Collectors.counting()));
        System.out.println("Commandes par client : " + parClient);

        Map<String, Integer> quantites = commandes.stream()
            .collect(Collectors.groupingBy(Commande::produit, TreeMap::new,
                     Collectors.summingInt(Commande::quantite)));
        System.out.println("Quantités par produit : " + quantites);

        String produits = commandes.stream()
            .map(Commande::produit)
            .distinct()
            .sorted()
            .collect(Collectors.joining(", "));
        System.out.println("Produits distincts : " + produits);

        double chiffre = commandes.stream().mapToDouble(Commande::total).sum();
        System.out.printf(Locale.ROOT, "Chiffre d'affaires : %.2f%n", chiffre);

        Optional<Commande> plusGrosse = commandes.stream()
            .max(Comparator.comparingDouble(Commande::total));
        System.out.println("Plus grosse commande : "
            + plusGrosse.map(c -> c.client() + "/" + c.produit()).orElse("aucune"));

        Optional<Commande> introuvable = commandes.stream()
            .filter(c -> c.produit().equals("imprimante"))
            .findFirst();
        System.out.println("Imprimante : " + introuvable.map(Commande::client).orElse("aucune commande"));

        long auMoinsDeux = commandes.stream().filter(c -> c.quantite() >= 2).count();
        System.out.println("Commandes >= 2 unités : " + auMoinsDeux);

        boolean toutesPositives = commandes.stream().allMatch(c -> c.total() > 0);
        boolean aucuneGratuite = commandes.stream().noneMatch(c -> c.total() == 0);
        System.out.println("Toutes positives : " + toutesPositives + " ; aucune gratuite : " + aucuneGratuite);

        double moyenne = commandes.stream().mapToDouble(Commande::total).average().orElse(0);
        System.out.printf(Locale.ROOT, "Total moyen : %.2f%n", moyenne);

        Map<Boolean, List<Commande>> partage = commandes.stream()
            .collect(Collectors.partitioningBy(c -> c.total() >= 50));
        System.out.println("Grosses commandes : " + partage.get(true).size()
            + " ; petites : " + partage.get(false).size());
    }
}
`,
          expected: `Commandes par client : {Amina=2, Omar=2, Salma=1}
Quantités par produit : {clavier=6, ecran=1, souris=1}
Produits distincts : clavier, ecran, souris
Chiffre d'affaires : 285.50
Plus grosse commande : Amina/ecran
Imprimante : aucune commande
Commandes >= 2 unités : 2
Toutes positives : true ; aucune gratuite : true
Total moyen : 57.10
Grosses commandes : 3 ; petites : 2
`,
          note: '`groupingBy` avec `TreeMap::new` garantit un ordre de clés reproductible. `joining` concatène, `mapToDouble(...).sum()` agrège, `max` renvoie un `Optional`. `partitioningBy` sépare les commandes selon un seuil, et `orElse` fournit une valeur de repli.'
        }
      ]
    }
  ]
});
