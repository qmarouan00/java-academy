window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch3',
  number: 3,
  title: 'API Java et programmation avancée',
  duration: '4 h 00',
  description: 'Maîtriser les exceptions, les chaînes (String/StringBuilder), le Collections Framework, les génériques, les dates (java.time), la manipulation de fichiers et l’introduction aux Streams.',
  topics: [
    {
      id: 'ch3-exceptions',
      title: 'Gestion des exceptions : try, catch, finally, throw et throws',
      content: `## L'essentiel

- Une **exception** interrompt le déroulement normal d’un programme lors d’une erreur (ex. division par zéro → \`ArithmeticException\`).
- **\`try / catch / finally\`** : \`try\` surveille le code risqué ; \`catch\` intercepte un type précis (du **plus spécifique au plus général**) ; \`finally\` s’exécute **toujours** (nettoyage).
- **\`throw\` vs \`throws\`** : \`throw\` **lève** une exception dans le corps ; \`throws\` **déclare** dans la signature les exceptions vérifiées propagées à l’appelant.
- **\`try-with-resources\`** : ferme automatiquement toute ressource \`AutoCloseable\` (\`BufferedReader\`, \`Connection\`, \`PreparedStatement\`…).

## Syntaxe complète et try-with-resources

\`\`\`java
public double diviser(int a, int b) {
    try {
        return a / b;
    } catch (ArithmeticException e) {
        System.out.println("Erreur : " + e.getMessage());
        return 0;
    } finally {
        System.out.println("Opération terminée"); // exécuté même après return !
    }
}

// Fermeture automatique des ressources (Java 7+)
try (BufferedReader br = new BufferedReader(new FileReader("etudiants.txt"))) {
    String ligne = br.readLine();
} catch (IOException e) {
    System.out.println("Erreur E/S : " + e.getMessage());
}
\`\`\`

## Règles d’enchaînement des blocs

| Mot-clé | Rôle | Règle d’examen |
|---|---|---|
| \`try\` | Délimite le code surveillé | Doit être suivi d’au moins un \`catch\` ou un \`finally\` |
| \`catch\` | Traite un type d’exception | Du **plus spécifique** au **plus général** ; multi-catch \`A \\| B\` possible |
| \`finally\` | Libère les ressources | Exécuté même si un \`return\` est atteint dans \`try\` ou \`catch\` |
| \`throw\` | Déclenche une exception | Suivi d’un objet : \`throw new IllegalArgumentException("...");\` |
| \`throws\` | Déclare la propagation | Dans la signature de méthode : \`void lire() throws IOException\` |

:::exam À retenir pour l’examen
- Placer \`catch (Exception e)\` **avant** \`catch (IOException e)\` provoque une **erreur de compilation** (*exception already caught*).
- Ne jamais laisser un bloc \`catch\` vide : journalisez ou affichez un message clair.
- \`try-with-resources\` est la pratique standard pour les fichiers (TD 2) et pour JDBC (TD 3 et TD 4).
:::

:::piege finally et return
Ne mettez jamais d’instruction \`return\` dans un bloc \`finally\` : elle écraserait la valeur retournée par le \`try\` et masquerait toute exception levée.
:::`,
      examples: [
        {
          id: 'ch3-exceptions-demo',
          title: 'try / catch / finally, throw et fermeture automatique',
          code: `public class Main {
    static class RessourceSimulee implements AutoCloseable {
        private final String nom;
        RessourceSimulee(String nom) {
            this.nom = nom;
            System.out.println("Ouverture de " + nom);
        }
        @Override
        public void close() {
            System.out.println("Fermeture automatique de " + nom);
        }
    }

    static double diviser(int a, int b) {
        if (b == 0) {
            throw new IllegalArgumentException("Diviseur nul interdit");
        }
        return (double) a / b;
    }

    public static void main(String[] args) {
        int[] diviseurs = {2, 0};
        for (int d : diviseurs) {
            try {
                System.out.println("10 / " + d + " = " + diviser(10, d));
            } catch (IllegalArgumentException e) {
                System.out.println("Capturé : " + e.getMessage());
            } finally {
                System.out.println("  -> bloc finally exécuté");
            }
        }

        try (RessourceSimulee r = new RessourceSimulee("etudiants.txt")) {
            System.out.println("Traitement en cours...");
        }
    }
}
`,
          expected: `10 / 2 = 5.0
  -> bloc finally exécuté
Capturé : Diviseur nul interdit
  -> bloc finally exécuté
Ouverture de etudiants.txt
Traitement en cours...
Fermeture automatique de etudiants.txt
`,
          note: '`finally` s’exécute à chaque tour de boucle, erreur ou non. `try-with-resources` invoque automatiquement `close()` sur tout objet implémentant `AutoCloseable`.'
        }
      ]
    },
    {
      id: 'ch3-throwable',
      title: 'Hiérarchie Throwable : checked, unchecked et exceptions personnalisées',
      content: `## L'essentiel

- Toutes les erreurs et exceptions héritent de **\`Throwable\`**, divisé en deux branches : **\`Error\`** (grave, non récupérable) et **\`Exception\`** (gérable).
- **Exceptions vérifiées (*checked*)** : héritent d’\`Exception\` (hors \`RuntimeException\`), comme \`IOException\` et \`SQLException\` → traitement **obligatoire** (\`try/catch\` ou \`throws\`).
- **Exceptions non vérifiées (*unchecked*)** : héritent de \`RuntimeException\` (\`NullPointerException\`, \`ArithmeticException\`, \`NumberFormatException\`, \`IllegalArgumentException\`) → pas de \`throws\` obligatoire.
- **Exception personnalisée** : créer une classe \`extends Exception\` (vérifiée) ou \`extends RuntimeException\` (non vérifiée) en appelant \`super(message)\`.

## Arborescence Throwable

:::diagram
dir: TB
node throwable "Throwable" [accent]
node err "Error" [red]
  - OutOfMemoryError
  - StackOverflowError
node exc "Exception" [amber]
node rt "RuntimeException" [amber]
  sub: UNCHECKED
  - NullPointerException
  - ArithmeticException
node chk "Exceptions vérifiées" [green]
  sub: CHECKED
  - IOException
  - SQLException
  - ClassNotFoundException

throwable -> err
throwable -> exc
exc -> rt
exc -> chk
:::

| Catégorie | Exemples | Obligatoire (\`try/catch\` ou \`throws\`) ? |
|---|---|---|
| \`Error\` | \`OutOfMemoryError\`, \`StackOverflowError\` | Non : défaillance JVM, ne pas capturer |
| **Checked** | \`IOException\`, \`SQLException\`, \`ClassNotFoundException\` | **Oui** : vérifié par le compilateur |
| **Unchecked** | \`NullPointerException\`, \`ArithmeticException\`, \`IllegalArgumentException\` | Non : erreur de logique ou de saisie |

## Créer son exception métier (exemple du cours)

\`\`\`java
public class MoyenneInvalideException extends Exception {
    public MoyenneInvalideException(String message) {
        super(message);
    }
}
\`\`\`

:::exam À retenir pour l’examen
- \`SQLException\` (JDBC) et \`IOException\` (fichiers) sont des **exceptions vérifiées** : elles imposent \`try/catch\` ou \`throws\`.
- \`MoyenneInvalideException extends Exception\` est **vérifiée** ; si elle héritait de \`RuntimeException\`, elle serait **non vérifiée**.
- En cas de redéfinition (\`@Override\`), une sous-classe ne peut pas ajouter de nouvelles exceptions vérifiées dans \`throws\`.
:::

:::piege Oublier super(message)
Si le constructeur de votre exception personnalisée n’appelle pas \`super(message)\`, \`e.getMessage()\` renverra \`null\`.
:::

:::source Support officiel · CH3 API Java (Diapo 4)
- assets/java/cours/ch3-p04-exceptions.webp | Diapo 4 : Hiérarchie officielle des exceptions Java (Throwable)
:::`,
      examples: [
        {
          id: 'ch3-throwable-demo',
          title: 'Exception vérifiée MoyenneInvalideException et exception non vérifiée',
          code: `public class Main {
    static class MoyenneInvalideException extends Exception {
        private final double valeur;

        MoyenneInvalideException(String message, double valeur) {
            super(message);
            this.valeur = valeur;
        }

        double getValeur() { return valeur; }
    }

    static void enregistrerMoyenne(String etudiant, double moyenne) throws MoyenneInvalideException {
        if (etudiant == null || etudiant.isBlank()) {
            throw new IllegalArgumentException("Nom étudiant vide"); // unchecked
        }
        if (moyenne < 0 || moyenne > 20) {
            throw new MoyenneInvalideException("Moyenne hors [0, 20]", moyenne); // checked
        }
        System.out.println("Moyenne enregistrée pour " + etudiant + " : " + moyenne + "/20");
    }

    public static void main(String[] args) {
        try {
            enregistrerMoyenne("Amine", 15.5);
            enregistrerMoyenne("Sara", 22.0);
        } catch (MoyenneInvalideException e) {
            System.out.println("Checked -> " + e.getMessage() + " (reçu : " + e.getValeur() + ")");
        }

        try {
            enregistrerMoyenne("   ", 12.0);
        } catch (MoyenneInvalideException e) {
            System.out.println("Checked : " + e.getMessage());
        } catch (IllegalArgumentException e) {
            System.out.println("Unchecked -> " + e.getMessage());
        }
    }
}
`,
          expected: `Moyenne enregistrée pour Amine : 15.5/20
Checked -> Moyenne hors [0, 20] (reçu : 22.0)
Unchecked -> Nom étudiant vide
`,
          note: '`MoyenneInvalideException` hérite d’`Exception` (checked) : la méthode doit déclarer `throws` et `main` doit la capturer. `IllegalArgumentException` hérite de `RuntimeException` (unchecked).'
        }
      ]
    },
    {
      id: 'ch3-string',
      title: 'String immuable, StringBuilder et manipulation de chaînes',
      content: `## L'essentiel

- **\`String\` est immuable** (et \`final\`) : toute opération (\`toUpperCase\`, \`replace\`, \`trim\`, \`substring\`) crée une **nouvelle chaîne** sans modifier l’originale.
- **Comparaison** : utilisez toujours **\`.equals()\`** (ou \`equalsIgnoreCase()\`), **jamais \`==\`** qui compare uniquement les adresses mémoire (piège du *String pool*).
- **Méthodes incontournables** : \`length()\`, \`substring(debut, finExclue)\`, \`split(";")\`, \`trim()\`, \`contains()\`, \`replace()\`, \`indexOf()\`, \`String.join()\`, \`String.format()\`.
- **\`StringBuilder\`** : chaîne **mutable** à privilégier pour les concaténations dans une boucle (beaucoup plus rapide que \`+\` répété ; non synchronisé, contrairement à \`StringBuffer\`).

## String vs StringBuilder vs StringBuffer

| Critère | \`String\` | \`StringBuilder\` | \`StringBuffer\` |
|---|---|---|---|
| Mutable | Non (immuable) | **Oui** | **Oui** |
| Thread-safe | Oui (par immutabilité) | Non | Oui (synchronisé) |
| Concaténation en boucle | Lente (crée un objet par tour) | **Rapide (recommandé)** | Plus lent que \`StringBuilder\` |

## Manipulation typique (format fichier TD 2)

\`\`\`java
String ligne = "E001;Benali;Amine;P130045;IIDL;3";
String[] champs = ligne.split(";", -1);  // -1 conserve les champs vides en fin de ligne
String nomPropre = champs[1].trim().toUpperCase();

StringBuilder sb = new StringBuilder();
for (int i = 0; i < champs.length; i++) {
    if (i > 0) sb.append(" | ");
    sb.append(champs[i]);
}
String resume = sb.toString();
\`\`\`

:::exam Pièges d’examen sur String
- \`substring(0, 5)\` extrait 5 caractères : indices \`0, 1, 2, 3, 4\` (la borne de fin est **exclue**).
- \`"Note : " + 10 + 5\` vaut \`"Note : 105"\`, tandis que \`10 + 5 + " pts"\` vaut \`"15 pts"\` (évaluation de gauche à droite).
- \`split(".")\` ne découpe pas sur le point car \`split\` prend une **expression régulière** : il faut \`split("\\\\.")\`.
:::

:::astuce String pool
Deux littéraux identiques \`"Java"\` partagent la même instance dans le *String pool*, mais \`new String("Java")\` crée un objet distinct : ne comptez jamais sur \`==\`.
:::`,
      examples: [
        {
          id: 'ch3-string-demo',
          title: 'Immuabilité, split CSV, equals et StringBuilder',
          code: `public class Main {
    public static void main(String[] args) {
        String nom = "Amine";
        String complet = nom + " Benali";
        System.out.println("Original : " + nom + " | Complet : " + complet);
        System.out.println("Longueur : " + complet.length() + " | substring(0,5) : " + complet.substring(0, 5));

        String s1 = "IIDL", s2 = new String("IIDL");
        System.out.println("== : " + (s1 == s2) + " | equals : " + s1.equals(s2));

        String ligne = "E001;Benali;Amine;P130045;IIDL;3";
        String[] t = ligne.split(";", -1);
        System.out.println("Champs extraits : " + t.length + " | CNE = " + t[3]);

        double[] notes = {14.5, 16.0, 12.5};
        StringBuilder sb = new StringBuilder("Notes : ");
        for (int i = 0; i < notes.length; i++) {
            if (i > 0) sb.append(", ");
            sb.append(notes[i]);
        }
        System.out.println(sb.toString());
    }
}
`,
          expected: `Original : Amine | Complet : Amine Benali
Longueur : 12 | substring(0,5) : Amine
== : false | equals : true
Champs extraits : 6 | CNE = P130045
Notes : 14.5, 16.0, 12.5
`,
          note: '`nom` n’est jamais modifié par la concaténation. `split(";", -1)` est exactement la méthode utilisée dans `FichierUtil` du TD 2 pour découper les fiches étudiants.'
        }
      ]
    },
    {
      id: 'ch3-collections',
      title: 'Collections Framework : List, Set, Map et itération',
      content: `## L'essentiel

- Les **collections** remplacent avantageusement les tableaux de taille fixe : taille dynamique, recherche, suppression, tri (\`Collections.sort\`) et compatibilité Streams.
- **\`List<E>\`** (\`ArrayList\`, \`LinkedList\`) : **ordonnée**, **doublons autorisés**, accès par indice.
- **\`Set<E>\`** (\`HashSet\`, \`LinkedHashSet\`, \`TreeSet\`) : **aucun doublon** (\`TreeSet\` trie automatiquement).
- **\`Map<K, V>\`** (\`HashMap\`, \`LinkedHashMap\`, \`TreeMap\`) : **paires clé → valeur** avec **clés uniques** (interface distincte de \`Collection\`).
- Programmez toujours avec l’**interface** (\`List<Etudiant> liste = new ArrayList<>();\`) et utilisez \`Iterator<E>\` pour supprimer en cours de parcours.

## Comparatif List / Set / Map (Question 7 : Examen Normale 2026)

| Interface | Caractéristique principale | Doublons | Ordre | Implémentations clés | Usage typique |
|---|---|---|---|---|---|
| **\`List<E>\`** | Séquence indexée | Oui | Ordre d’insertion | \`ArrayList\`, \`LinkedList\` | Liste de produits, relevé de notes |
| **\`Set<E>\`** | Ensemble d’éléments uniques | **Non** | Non (\`HashSet\`), insertion (\`LinkedHashSet\`), trié (\`TreeSet\`) | \`HashSet\`, \`TreeSet\` | CNE uniques, catégories sans doublon |
| **\`Map<K, V>\`** | Association clé → valeur | Clés uniques (valeurs libres) | Variable (\`TreeMap\` trié par clé) | \`HashMap\`, \`LinkedHashMap\`, \`TreeMap\` | Indexer des étudiants par identifiant (TD 2) |

## Parcours et tri

- **Boucle \`for-each\`** : lecture simple (\`for (Etudiant e : liste)\`).
- **\`Iterator<E>\`** : indispensable si vous devez supprimer un élément pendant le parcours (\`it.remove()\`), sinon \`ConcurrentModificationException\`.
- **Tri** : implémenter \`Comparable<T>\` (\`compareTo\`) pour l’ordre naturel, ou passer un \`Comparator<T>\` à \`liste.sort(...)\` / \`Collections.sort(liste, comp)\`.

:::exam Points clés d’examen
- Les collections n’acceptent pas les types primitifs : écrivez \`List<Integer>\` et non \`List<int>\`.
- Dans une \`Map\`, \`put(cle, val)\` sur une clé déjà présente **remplace** l’ancienne valeur.
- Pour qu’un objet métier fonctionne correctement dans un \`HashSet\` ou comme clé de \`HashMap\`, il faut redéfinir **\`equals()\` et \`hashCode()\`**.
:::

:::piege Suppression dans List<Integer> et pendant for-each
Sur \`List<Integer>\`, \`list.remove(2)\` supprime l’**indice 2** ; pour supprimer la valeur \`2\`, utilisez \`list.remove(Integer.valueOf(2))\`. Ne supprimez jamais d’élément directement dans un \`for-each\` : utilisez \`Iterator.remove()\` ou \`removeIf(...)\`.
:::

:::source Support officiel · CH3 API Java (Diapos 6 & 15)
- assets/java/cours/ch3-p06-collections.webp | Diapo 6 : Vue d’ensemble du Java Collections Framework
- assets/java/cours/ch3-p15-choix-collection.webp | Diapo 15 : Tableau de choix de la bonne collection (List, Set, Map)
:::`,
      examples: [
        {
          id: 'ch3-collections-demo',
          title: 'List, Set, Map, Iterator et tri par Comparator',
          code: `import java.util.ArrayList;
import java.util.Comparator;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

public class Main {
    public static void main(String[] args) {
        List<String> filieres = new ArrayList<>(List.of("IIDL", "SMI", "IIDL", "SMP"));
        System.out.println("List (doublons autorisés) : " + filieres);

        // Suppression sûre pendant le parcours avec Iterator
        Iterator<String> it = filieres.iterator();
        while (it.hasNext()) {
            if (it.next().equals("SMP")) it.remove();
        }
        System.out.println("Après Iterator.remove(SMP) : " + filieres);

        Set<String> uniquesTries = new TreeSet<>(filieres);
        System.out.println("TreeSet (uniques et triés) : " + uniquesTries);

        Map<String, Double> moyennes = new LinkedHashMap<>();
        moyennes.put("E001", 14.5);
        moyennes.put("E002", 16.0);
        moyennes.put("E001", 15.0); // remplace la valeur précédente
        for (Map.Entry<String, Double> e : moyennes.entrySet()) {
            System.out.println("  " + e.getKey() + " -> " + e.getValue());
        }

        List<String> noms = new ArrayList<>(List.of("Youssef", "Amine", "Sara"));
        noms.sort(Comparator.naturalOrder());
        System.out.println("Noms triés : " + noms);
    }
}
`,
          expected: `List (doublons autorisés) : [IIDL, SMI, IIDL, SMP]
Après Iterator.remove(SMP) : [IIDL, SMI, IIDL]
TreeSet (uniques et triés) : [IIDL, SMI]
  E001 -> 15.0
  E002 -> 16.0
Noms triés : [Amine, Sara, Youssef]
`,
          note: '`Iterator.remove()` évite `ConcurrentModificationException`. `TreeSet` élimine les doublons et trie automatiquement, tandis que `LinkedHashMap` conserve l’ordre d’insertion (comme dans `GestionEtudiants` du TD 2).'
        }
      ]
    },
    {
      id: 'ch3-generics',
      title: 'Génériques (Generics) : classes, méthodes et bornes',
      content: `## L'essentiel

- Les **génériques** (\`<T>\`, \`<K, V>\`) garantissent la **sécurité de typage à la compilation**, suppriment les casts explicites et évitent de dupliquer le code pour chaque type.
- Syntaxe : **classe générique** (\`class Boite<T>\`), **méthode générique** (\`<T> T premier(List<T>)\`) et opérateur **diamant** (\`new ArrayList<>()\`).
- **Bornes et wildcards (PECS)** : \`<? extends Number>\` pour **lire** (Producteur) ; \`<? super Integer>\` pour **ajouter** (Consommateur) ; \`<?>\` pour tout type en lecture.
- **Effacement de type (*type erasure*)** : les paramètres génériques sont effacés dans le bytecode → impossible d’écrire \`new T()\`, \`new T[10]\` ou \`List<int>\`.

## Classe générique, méthode générique et wildcards

\`\`\`java
public class Boite<T> {
    private T contenu;
    public void deposer(T valeur) { this.contenu = valeur; }
    public T recuperer() { return contenu; }
}

public static <T> T premier(List<T> liste) {
    return liste.isEmpty() ? null : liste.get(0);
}
\`\`\`

| Syntaxe | Signification | Opération autorisée |
|---|---|---|
| \`<T extends Number>\` | \`T\` est \`Number\` ou une sous-classe | Appeler \`doubleValue()\` sur \`T\` |
| \`List<? extends Number>\` | Liste de \`Number\` ou sous-type | **Lire** des \`Number\` (**P**roducer **E**xtends) |
| \`List<? super Integer>\` | Liste d’\`Integer\` ou super-type | **Ajouter** des \`Integer\` (**C**onsumer **S**uper) |
| \`List<?>\` | Type inconnu | Lire des \`Object\` uniquement |

## Limites liées au type erasure

- Les primitifs sont interdits : utilisez \`List<Integer>\` au lieu de \`List<int>\`.
- \`x instanceof List<String>\` ne compile pas (utilisez \`x instanceof List<?>\`).
- Pas de tableaux génériques (\`new Boite<String>[5]\` interdit) : préférez \`List<Boite<String>>\`.

:::exam À retenir pour l’examen
- Les génériques détectent les erreurs de type à la **compilation** (au lieu d’un \`ClassCastException\` à l’exécution).
- Retenez la règle **PECS** : *Producer Extends, Consumer Super*.
- N’utilisez jamais de **raw types** (\`List l = new ArrayList();\`) qui désactivent les vérifications génériques.
:::

:::piege Invariance des génériques
Même si \`Integer extends Number\`, \`List<Integer>\` n’est **pas** un sous-type de \`List<Number>\` ! Pour accepter les deux en lecture, déclarez le paramètre \`List<? extends Number>\`.
:::`,
      examples: [
        {
          id: 'ch3-generics-demo',
          title: 'Boîte<T>, méthode générique et wildcards bornés',
          code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    static class Boite<T> {
        private T contenu;
        void deposer(T contenu) { this.contenu = contenu; }
        T recuperer() { return contenu; }
    }

    static <T> T premier(List<T> liste) {
        return liste.isEmpty() ? null : liste.get(0);
    }

    static double somme(List<? extends Number> nombres) {
        double total = 0;
        for (Number n : nombres) total += n.doubleValue();
        return total;
    }

    static void ajouterEntiers(List<? super Integer> liste) {
        liste.add(42);
    }

    public static void main(String[] args) {
        Boite<String> boite = new Boite<>();
        boite.deposer("Java");
        String texte = boite.recuperer(); // aucun cast
        System.out.println("Boîte : " + texte);

        List<Integer> entiers = new ArrayList<>(List.of(10, 20, 30));
        System.out.println("Premier : " + premier(entiers));
        System.out.println("Somme des entiers : " + somme(entiers));
        System.out.println("Somme des réels : " + somme(List.of(1.5, 2.5, 0.5)));

        List<Number> nombres = new ArrayList<>();
        ajouterEntiers(nombres);
        System.out.println("Liste de Number : " + nombres);

        Boite<Integer> age = new Boite<>();
        age.deposer(21);
        int valeur = age.recuperer() + 1;
        System.out.println("Âge l'an prochain : " + valeur);
    }
}
`,
          expected: `Boîte : Java
Premier : 10
Somme des entiers : 60.0
Somme des réels : 4.5
Liste de Number : [42]
Âge l'an prochain : 22
`,
          note: '`Boite<String>` n’accepte que des `String` sans aucun cast. `somme` accepte toute liste de sous-types de `Number` (`? extends Number`), et `ajouterEntiers` accepte `List<Integer>`, `List<Number>` ou `List<Object>` (`? super Integer`).'
        }
      ]
    },
    {
      id: 'ch3-dates-fichiers',
      title: 'Dates (java.time) et manipulation de fichiers (java.io)',
      content: `## L'essentiel

- **Dates modernes (\`java.time\`)** : \`LocalDate\`, \`LocalTime\`, \`LocalDateTime\` et \`DateTimeFormatter\` remplacent avantageusement l’ancienne classe \`java.util.Date\` (immuables et fiables).
- **Classe \`java.io.File\`** : représente un chemin de fichier ou répertoire (\`exists()\`, \`createNewFile()\`, \`delete()\`, \`mkdirs()\`).
- **Écriture texte** : \`FileWriter(chemin, append)\` (\`append = false\` écrase, \`true\` ajoute à la fin) combiné à \`BufferedWriter\` ou \`PrintWriter\`.
- **Lecture texte** : \`BufferedReader\` autour d’un \`FileReader\` pour lire ligne par ligne avec \`readLine()\`.
- **Sécurité des flux** : toujours utiliser **\`try-with-resources\`** et gérer l’exception vérifiée **\`IOException\`**.

## Dates avec java.time

\`\`\`java
LocalDate inscription = LocalDate.of(2026, 9, 15);
DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy");
String texte = inscription.format(fmt);                  // "15/09/2026"
LocalDate parsee = LocalDate.parse("20/06/2027", fmt);
\`\`\`

## Lecture et écriture de fichiers texte (TP 10 & TD 2)

\`\`\`java
// Écriture (append = false écrase, append = true ajoute en fin de fichier)
try (PrintWriter pw = new PrintWriter(new FileWriter("Etudiant.txt", false))) {
    pw.println("E001;Benali;Amine;P130045;IIDL;3");
} catch (IOException e) {
    System.out.println("Erreur d'écriture : " + e.getMessage());
}

// Lecture ligne par ligne
try (BufferedReader br = new BufferedReader(new FileReader("Etudiant.txt"))) {
    String ligne;
    while ((ligne = br.readLine()) != null) {
        String[] champs = ligne.split(";", -1);
        // reconstruire l'objet Etudiant
    }
} catch (IOException e) {
    System.out.println("Erreur de lecture : " + e.getMessage());
}
\`\`\`

| Classe \`java.io\` | Rôle | Méthode principale |
|---|---|---|
| \`File\` | Métadonnées du fichier / répertoire | \`createNewFile()\`, \`exists()\`, \`delete()\` |
| \`FileWriter\` / \`PrintWriter\` | Écriture de texte (écrasement ou ajout) | \`write()\`, \`println()\` |
| \`FileReader\` / \`BufferedReader\` | Lecture tamponnée ligne par ligne | \`readLine()\` (renvoie \`null\` en fin de fichier) |

:::exam À retenir pour l’examen
- \`FileWriter("etudiants.txt", true)\` **ajoute** à la fin ; \`FileWriter("etudiants.txt", false)\` (ou sans 2e argument) **écrase** le fichier existant.
- \`IOException\` est une exception **vérifiée** : obligatoire dans \`try/catch\` ou \`throws\`.
- Pour supprimer un fichier en Java, on appelle \`new File("Etudiant.txt").delete()\` (attention : c’est bien sur \`File\`, pas sur \`FileWriter\`).
:::

:::piege Format de date DateTimeFormatter
\`MM\` désigne les **mois** (01–12), alors que \`mm\` désigne les **minutes** (00–59) ! Écrivez \`"dd/MM/yyyy"\`, jamais \`"dd/mm/yyyy"\`.
:::`,
      examples: [
        {
          id: 'ch3-dates-fichiers-demo',
          title: 'LocalDate, DateTimeFormatter et flux BufferedReader/PrintWriter en mémoire',
          code: `import java.io.BufferedReader;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringReader;
import java.io.StringWriter;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;

public class Main {
    public static void main(String[] args) {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        LocalDate rentree = LocalDate.of(2026, 9, 15);
        LocalDate examen = LocalDate.parse("15/01/2027", fmt);
        long jours = ChronoUnit.DAYS.between(rentree, examen);
        System.out.println("Rentrée : " + rentree.format(fmt) + " | Examen : " + examen.format(fmt));
        System.out.println("Durée du semestre : " + jours + " jours");

        // Simulation fidèle de FileWriter/PrintWriter puis FileReader/BufferedReader en mémoire
        StringWriter bufferFichier = new StringWriter();
        try (PrintWriter pw = new PrintWriter(bufferFichier)) {
            pw.println("E001;Benali;Amine;14.5");
            pw.println("E002;Alami;Sara;16.0");
        }

        try (BufferedReader br = new BufferedReader(new StringReader(bufferFichier.toString()))) {
            String ligne;
            while ((ligne = br.readLine()) != null) {
                String[] t = ligne.split(";", -1);
                System.out.println("Lu -> " + t[0] + " : " + t[2] + " " + t[1] + " (" + t[3] + "/20)");
            }
        } catch (IOException e) {
            System.out.println("Erreur E/S : " + e.getMessage());
        }
    }
}
`,
          expected: `Rentrée : 15/09/2026 | Examen : 15/01/2027
Durée du semestre : 122 jours
Lu -> E001 : Amine Benali (14.5/20)
Lu -> E002 : Sara Alami (16.0/20)
`,
          note: 'L’exemple utilise `PrintWriter` et `BufferedReader` avec `try-with-resources` (exactement comme `FichierUtil` du TD 2, mais sur un flux mémoire déterministe) ainsi que `LocalDate` et `DateTimeFormatter`.'
        }
      ]
    },
    {
      id: 'ch3-streams',
      title: 'Introduction aux Streams Java 8+ (filter, map, sorted, collect)',
      content: `## L'essentiel

- Un **Stream** (\`java.util.stream\`) traite une collection comme un **pipeline déclaratif** d’opérations chaînées, **sans modifier la collection source**.
- **Opérations intermédiaires** (paresseuses / *lazy*) : \`filter(prédicat)\`, \`map(fonction)\`, \`sorted()\`, \`distinct()\`, \`limit(n)\`.
- **Opérations terminales** (déclenchent l’exécution) : \`collect(Collectors.toList())\`, \`toList()\`, \`forEach()\`, \`count()\`, \`mapToDouble(...).average()\`.
- **Expressions lambda** (\`e -> e.getMoyenne() >= 10\`) et **références de méthode** (\`Etudiant::getNom\`) rendent le code concis et lisible.

## Pipeline Stream sur la classe Etudiant (exemple du cours)

\`\`\`java
List<String> admis = etudiants.stream()
    .filter(e -> e.getMoyenne() >= 10)   // garde uniquement les admis
    .map(Etudiant::getNom)               // transforme Etudiant -> String (nom)
    .sorted()                            // trie par ordre alphabétique
    .collect(Collectors.toList());       // matérialise le résultat en List

double moyenneGenerale = etudiants.stream()
    .mapToDouble(Etudiant::getMoyenne)
    .average()
    .orElse(0.0);
\`\`\`

## Opérations intermédiaires vs terminales

| Étape | Exemples | Effet |
|---|---|---|
| **Source** | \`liste.stream()\`, \`Arrays.stream(tab)\` | Ouvre le flux |
| **Intermédiaire** | \`filter\`, \`map\`, \`sorted\`, \`distinct\` | Renvoie un nouveau \`Stream\` (non exécuté tant qu’il n’y a pas de terminale) |
| **Terminale** | \`collect\`, \`count\`, \`average\`, \`anyMatch\`, \`forEach\` | Consomme le flux et produit le résultat final |

:::exam À retenir pour l’examen
- Un \`Stream\` est **à usage unique** : une fois consommé par une opération terminale, le réutiliser lève \`IllegalStateException\`.
- \`average()\`, \`min()\`, \`max()\` renvoient un **\`Optional\`** (ou \`OptionalDouble\`) : utilisez \`.orElse(0.0)\` pour éviter les erreurs sur liste vide.
- Un Stream ne modifie jamais la collection d’origine : il produit une nouvelle liste ou une valeur agrégée.
:::

:::piege Oublier l’opération terminale
Sans opération terminale (\`collect\`, \`forEach\`, \`count\`…), aucune opération intermédiaire (\`filter\`, \`map\`) n’est exécutée !
:::

:::source Support officiel · CH3 API Java (Diapo 23)
- assets/java/cours/ch3-p23-streams.webp | Diapo 23 : Introduction aux Streams Java 8+
:::`,
      examples: [
        {
          id: 'ch3-streams-demo',
          title: 'Filtrage, transformation, tri et moyenne générale avec Stream',
          code: `import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

public class Main {
    static class Etudiant {
        private final String nom;
        private final double moyenne;

        Etudiant(String nom, double moyenne) {
            this.nom = nom;
            this.moyenne = moyenne;
        }

        String getNom() { return nom; }
        double getMoyenne() { return moyenne; }
    }

    public static void main(String[] args) {
        List<Etudiant> etudiants = List.of(
            new Etudiant("Youssef", 16.0),
            new Etudiant("Sara", 9.0),
            new Etudiant("Amine", 14.5),
            new Etudiant("Khadija", 12.5)
        );

        List<String> admis = etudiants.stream()
            .filter(e -> e.getMoyenne() >= 10.0)
            .map(Etudiant::getNom)
            .sorted()
            .collect(Collectors.toList());

        double moyenneGenerale = etudiants.stream()
            .mapToDouble(Etudiant::getMoyenne)
            .average()
            .orElse(0.0);

        long nbMentionsBien = etudiants.stream()
            .filter(e -> e.getMoyenne() >= 14.0)
            .count();

        System.out.println("Admis triés : " + admis);
        System.out.printf(Locale.ROOT, "Moyenne générale : %.2f/20%n", moyenneGenerale);
        System.out.println("Mentions >= 14 : " + nbMentionsBien);
    }
}
`,
          expected: `Admis triés : [Amine, Khadija, Youssef]
Moyenne générale : 13.00/20
Mentions >= 14 : 2
`,
          note: 'Le pipeline `stream().filter(...).map(...).sorted().collect(...)` sélectionne les étudiants admis sans boucle manuelle et sans altérer la liste source.'
        }
      ]
    },
    {
      id: 'ch3-td-examen',
      title: 'TD 2 et examen : Gestion universitaire (Map, fichiers ;) et Collections',
      content: `## L'essentiel

:::enonce Série N° 2 (TD 2), Gestion Universitaire (Console, POO, Collections & Fichiers)
La Faculté des Sciences de Tétouan souhaite développer une application Java en mode console pour gérer les étudiants, professeurs et administrateurs, avec persistance dans des fichiers texte structurés.

### Modélisation (POO)
Créer une classe abstraite \`Personne\` (\`identifiant\`, \`nom\`, \`prenom\`). Définir les classes \`Etudiant\`, \`Professeur\` et \`Administrateur\` qui héritent de \`Personne\`, avec leurs attributs propres (ex. \`CNE\`, \`filiere\`, \`niveau\` pour \`Etudiant\`).

### POO et chaînes
Assurer l'encapsulation des attributs. Redéfinir \`afficherInformations()\` dans les classes dérivées. Prévoir au moins une surcharge de constructeur ou de méthode. Utiliser \`String\` pour vérifier et manipuler les noms, prénoms et identifiants.

### Collections
Utiliser une collection \`Map\` ou \`Set\` pour conserver les étudiants en mémoire et éviter les doublons d'identifiant.

### Fichiers et exceptions
Enregistrer et charger les étudiants depuis un fichier texte structuré (un étudiant par ligne, champs séparés par \`;\`). Prévoir un fichier distinct pour les professeurs et les administrateurs, et gérer les exceptions liées aux opérations de fichiers.

### Menu et traitements
Mettre en place un menu textuel répétitif traité avec \`switch\` proposant :
1. Ajouter un étudiant
2. Modifier un étudiant
3. Supprimer un étudiant
4. Rechercher un étudiant
5. Afficher tous les étudiants
0. Quitter
:::

:::enonce Examen Normale 2026 : Collections en Java (Q7 · 2 pts)
Question transversale issue de l'examen final 2026 (FST Tétouan).

### Question 7 : List, Set et Map (2 pts)
Expliquez la différence entre les principaux types de collections en Java : \`List\`, \`Set\` et \`Map\`.
Donnez pour chacun un exemple d'implémentation concrète et précisez leurs usages typiques.
:::

:::correction Examen Normale 2026 : Q7 (Collections)
### Indice
Comparez chaque collection selon 3 critères : **ordre**, **doublons autorisés**, et **mode d'accès** (indice ou clé).

### Corrigé
- **\`List<E>\`** (\`ArrayList\`) : ordonnée, doublons autorisés, accès par indice. Idéale pour afficher des lignes de commande.
- **\`Set<E>\`** (\`HashSet\`, \`TreeSet\`) : sans doublons. Idéal pour stocker des CNE ou catégories uniques.
- **\`Map<K, V>\`** (\`HashMap\`, \`LinkedHashMap\`) : couple clé unique → valeur. Idéale pour rechercher un étudiant par ID.
:::

## Corrigé synthèse : TD 2 (GestionEtudiants + FichierUtil)

\`\`\`java
public boolean ajouter(Etudiant e) {
    if (etudiants.containsKey(e.getIdentifiant())) return false; // anti-doublon
    etudiants.put(e.getIdentifiant(), e);
    sauvegarder();
    return true;
}

// Reconstitution depuis une ligne "ID;Nom;Prenom;CNE;Filiere;Niveau"
String[] t = ligne.split(";", -1);
if (t.length == 6) {
    Etudiant e = new Etudiant(t[0], t[1], t[2], t[3], t[4], Integer.parseInt(t[5]));
    etudiants.put(e.getIdentifiant(), e);
}
\`\`\`

## Corrigé type : Question 7 (Examen Normale 2026)

- **\`List<E>\`** (ex. \`ArrayList<Produit>\`) : collection ordonnée avec **doublons autorisés** et accès par indice : idéale pour afficher les lignes d’une commande ou d’une table.
- **\`Set<E>\`** (ex. \`HashSet<String>\` ou \`TreeSet<String>\`) : collection **sans doublons** : idéale pour stocker des codes CNE ou des noms de catégories uniques.
- **\`Map<K, V>\`** (ex. \`HashMap<String, Etudiant>\` ou \`LinkedHashMap\`) : association **clé unique → valeur** : idéale pour rechercher instantanément un étudiant par son identifiant ou numéro APOGEE.

:::exam Pourquoi LinkedHashMap dans le TD 2 ?
\`LinkedHashMap\` garantit l’**unicité des identifiants** (clé), offre une recherche en **O(1)** comme \`HashMap\`, tout en conservant l’**ordre d’insertion** pour un affichage propre dans le menu et dans le fichier texte.
:::

:::source Énoncé officiel · TD 2 Java (Gestion universitaire)
- assets/java/tds/td2-java.webp | Feuille officielle du TD N°2 Java (Collections & Fichiers)
:::`,
      examples: [
        {
          id: 'ch3-td2-correction',
          title: 'Corrigé TD 2 : GestionEtudiants (Map) + sérialisation fichier ";"',
          code: `import java.io.BufferedReader;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringReader;
import java.io.StringWriter;
import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    static abstract class Personne {
        private final String id;
        private String nom;
        private String prenom;

        Personne(String id, String nom, String prenom) {
            if (id == null || id.isBlank()) throw new IllegalArgumentException("ID obligatoire");
            this.id = id.trim();
            this.nom = nom.trim();
            this.prenom = prenom.trim();
        }

        String getId() { return id; }
        String getNom() { return nom; }
        String getPrenom() { return prenom; }
        void setNom(String nom) { this.nom = nom.trim(); }
        void setPrenom(String prenom) { this.prenom = prenom.trim(); }
        String ligneFichier() { return id + ";" + nom + ";" + prenom; }
    }

    static class Etudiant extends Personne {
        private String cne;
        private String filiere;
        private int niveau;

        Etudiant(String id, String nom, String prenom, String cne, String filiere, int niveau) {
            super(id, nom, prenom);
            this.cne = cne.trim();
            this.filiere = filiere.trim();
            this.niveau = niveau;
        }

        Etudiant(String id, String nom, String prenom, String cne, String filiere) {
            this(id, nom, prenom, cne, filiere, 1); // surcharge demandée au TD 2
        }

        void modifier(String nom, String prenom, String cne, String filiere, int niveau) {
            setNom(nom); setPrenom(prenom);
            this.cne = cne.trim(); this.filiere = filiere.trim(); this.niveau = niveau;
        }

        @Override
        String ligneFichier() {
            return super.ligneFichier() + ";" + cne + ";" + filiere + ";" + niveau;
        }

        @Override
        public String toString() {
            return getId() + " | " + getNom() + " " + getPrenom() + " | CNE=" + cne + " | " + filiere + " S" + niveau;
        }
    }

    static String sauvegarder(Map<String, Etudiant> map) {
        StringWriter sw = new StringWriter();
        try (PrintWriter pw = new PrintWriter(sw)) {
            for (Etudiant e : map.values()) pw.println(e.ligneFichier());
        }
        return sw.toString();
    }

    static Map<String, Etudiant> charger(String contenu) throws IOException {
        Map<String, Etudiant> map = new LinkedHashMap<>();
        try (BufferedReader br = new BufferedReader(new StringReader(contenu))) {
            String ligne;
            while ((ligne = br.readLine()) != null) {
                String[] t = ligne.split(";", -1);
                if (t.length == 6) {
                    Etudiant e = new Etudiant(t[0], t[1], t[2], t[3], t[4], Integer.parseInt(t[5]));
                    map.put(e.getId(), e);
                }
            }
        }
        return map;
    }

    public static void main(String[] args) throws IOException {
        Map<String, Etudiant> base = new LinkedHashMap<>();
        Etudiant e1 = new Etudiant("E001", "Benali", "Amine", "P130045", "IIDL", 5);
        Etudiant e2 = new Etudiant("E002", "Alami", "Sara", "P130098", "IIDL");
        base.put(e1.getId(), e1);
        base.put(e2.getId(), e2);

        boolean doublon = base.containsKey("E001");
        System.out.println("Refus doublon E001 : " + doublon);

        e2.modifier("Alami", "Sara", "P130098", "IIDL", 5);
        String fichier = sauvegarder(base);
        Map<String, Etudiant> recharge = charger(fichier);

        System.out.println("Étudiants rechargés depuis fichier (" + recharge.size() + ") :");
        for (Etudiant e : recharge.values()) System.out.println("  " + e);
    }
}
`,
          expected: `Refus doublon E001 : true
Étudiants rechargés depuis fichier (2) :
  E001 | Benali Amine | CNE=P130045 | IIDL S5
  E002 | Alami Sara | CNE=P130098 | IIDL S5
`,
          note: 'Fidèle au corrigé officiel du TD 2 (`Personne`, `Etudiant`, `GestionEtudiants` avec `LinkedHashMap`, et format `;` de `FichierUtil`), exécuté de manière déterministe en mémoire.'
        }
      ]
    }
  ]
});
