window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch3',
  number: 3,
  title: 'API Java et Programmation Avancée',
  duration: '4 h 00',
  description: 'Gérer les erreurs avec les exceptions, manipuler les chaînes efficacement, découvrir le Collections Framework et sécuriser le typage avec les génériques.',
  topics: [
    {
      id: 'ch3-exceptions',
      title: 'Gestion des exceptions : try, catch, finally, throw, throws',
      content: `## Anatomie d’un bloc de gestion d’erreurs

\`\`\`java
try {
    // code susceptible de lever une exception
    int r = a / b;
} catch (ArithmeticException e) {
    // traiter l'exception
    System.out.println("Erreur : " + e.getMessage());
} catch (Exception e) {
    // catch plus général APRÈS les plus spécifiques
} finally {
    // TOUJOURS exécuté (nettoyage, fermeture de ressources)
}
\`\`\`

- **\`try\`** : délimite le code surveillé.
- **\`catch\`** : capture un type d’exception et le traite. **Ordre obligatoire** : du plus spécifique au plus général (sinon erreur de compilation : *exception already caught*).
- **\`finally\`** : s’exécute dans **tous les cas** (succès, exception, \`return\`), sauf arrêt brutal de la JVM (\`System.exit\`) ou plantage.
- **Multi-catch** (Java 7+) : \`catch (IOException | SQLException e)\`.
- **\`throw\`** : lève explicitement une exception (\`throw new IllegalArgumentException("...");\`).
- **\`throws\`** : dans la signature d’une méthode, déclare les exceptions **vérifiées** qu’elle peut propager à l’appelant.
- **\`try-with-resources\`** : ferme automatiquement toute ressource \`AutoCloseable\` (fichiers, flux, connexions).

\`\`\`java
try (BufferedReader br = Files.newBufferedReader(chemin)) {
    return br.readLine();
} // br.close() est appelé automatiquement, même en cas d'exception
\`\`\`

:::exam throw vs throws
- \`throw\` est une **instruction** qui déclenche une exception à l’exécution.
- \`throws\` est une **déclaration** dans la signature de la méthode : « je ne traite pas cette exception vérifiée, mon appelant doit le faire ».
- \`finally\` s’exécute **même si un \`return\` est rencontré** dans le \`try\` ou le \`catch\`.
- Un \`catch (Exception e)\` placé avant un \`catch (IOException e)\` ne compile pas.
:::

:::piege finally et return
Évitez de modifier la valeur de retour dans \`finally\` : cela peut écraser le résultat du \`try\` et rendre le code trompeur. Utilisez \`finally\` pour la **libération des ressources**, ou mieux, \`try-with-resources\`.
:::`,
      examples: [
        {
          id: 'ch3-exceptions-demo',
          title: 'try / catch / finally, throw et propagation',
          code: `public class Main {
    static double diviser(int a, int b) {
        if (b == 0) {
            throw new IllegalArgumentException("Le diviseur ne peut pas être nul");
        }
        return (double) a / b;
    }

    static int lireAge(String texte) throws NumberFormatException {
        return Integer.parseInt(texte);
    }

    public static void main(String[] args) {
        int[] numerateurs = {10, 20, 30};
        int[] denominateurs = {2, 0, 5};

        for (int i = 0; i < numerateurs.length; i++) {
            try {
                double resultat = diviser(numerateurs[i], denominateurs[i]);
                System.out.println(numerateurs[i] + " / " + denominateurs[i] + " = " + resultat);
            } catch (IllegalArgumentException e) {
                System.out.println("Erreur : " + e.getMessage());
            } finally {
                System.out.println("  fin du calcul n°" + (i + 1));
            }
        }

        try {
            System.out.println("Âge lu : " + lireAge("vingt"));
        } catch (NumberFormatException e) {
            System.out.println("Âge invalide : veuillez saisir un entier.");
        }

        System.out.println("Le programme continue après les erreurs.");
    }
}
`,
          expected: `10 / 2 = 5.0
  fin du calcul n°1
Erreur : Le diviseur ne peut pas être nul
  fin du calcul n°2
30 / 5 = 6.0
  fin du calcul n°3
Âge invalide : veuillez saisir un entier.
Le programme continue après les erreurs.
`,
          note: '`finally` s’exécute pour chaque itération, qu’il y ait eu exception ou non. `lireAge` déclare `throws NumberFormatException` (non vérifiée) : l’appelant peut la capturer pour éviter l’arrêt du programme.'
        }
      ]
    },
    {
      id: 'ch3-throwable',
      title: 'Hiérarchie Throwable : exceptions vérifiées (checked) vs non vérifiées (unchecked)',
      content: `## L’arborescence des erreurs en Java

\`\`\`diagram
                    ┌───────────────┐
                    │  Throwable    │
                    └───────┬───────┘
            ┌───────────────┴────────────────┐
            ▼                                ▼
     ┌────────────┐                   ┌────────────┐
     │   Error    │                   │ Exception  │
     │ (non géré) │                   │ (gérable)  │
     └─────┬──────┘                   └─────┬──────┘
  OutOfMemoryError                    ┌────┴─────────────┐
  StackOverflowError                  ▼                  ▼
  AssertionError              RuntimeException     IOException
                              (UNCHECKED)          SQLException
                              NullPointerException ClassNotFoundException
                              ArithmeticException  InterruptedException
                              IndexOutOfBounds...  (CHECKED)
\`\`\`

| Catégorie | Hérite de | Traitement obligatoire ? | Exemples |
|---|---|---|---|
| **Checked** (vérifiée) | \`Exception\` (hors \`RuntimeException\`) | **Oui** : \`try/catch\` ou \`throws\` | \`IOException\`, \`SQLException\`, \`ClassNotFoundException\`, \`InterruptedException\`, \`ParseException\` |
| **Unchecked** (non vérifiée) | \`RuntimeException\` | Non (bonne pratique : prévenir / capturer) | \`NullPointerException\`, \`ArithmeticException\`, \`ArrayIndexOutOfBoundsException\`, \`ClassCastException\`, \`NumberFormatException\`, \`IllegalArgumentException\` |
| **Error** | \`Throwable\` | Non : problème **grave de la JVM**, à ne pas capturer | \`OutOfMemoryError\`, \`StackOverflowError\`, \`VirtualMachineError\` |

## Méthodes utiles de Throwable

\`getMessage()\`, \`toString()\`, \`printStackTrace()\`, \`getCause()\`, \`getClass().getSimpleName()\`.

:::exam Règles à connaître par cœur
- **Checked** = le compilateur **oblige** à traiter l’exception (\`catch\`) ou à la déclarer (\`throws\`).
- **Unchecked** = \`RuntimeException\` et ses sous-classes : le compilateur n’impose rien, mais une erreur non capturée **interrompt** le programme (pile d’appels affichée).
- \`Error\` ne doit **pas** être capturé : il traduit une défaillance de la JVM (mémoire insuffisante, pile saturée).
- \`NumberFormatException\` est une sous-classe de \`IllegalArgumentException\` (elle-même \`RuntimeException\`).
- Hiérarchie complète : \`Object → Throwable → Exception → RuntimeException → …\` et \`Throwable → Error\`.
:::

:::piege Héritage et throws
Si une méthode redéfinie dans une sous-classe déclare des exceptions **vérifiées**, elle ne peut pas en ajouter de nouvelles ni élargir celles de la superclasse ; elle peut en déclarer moins, ou des sous-classes. Les exceptions non vérifiées ne sont pas concernées.
:::`,
      examples: [
        {
          id: 'ch3-throwable-demo',
          title: 'Exception vérifiée (Class.forName) et non vérifiée (ArithmeticException)',
          code: `public class Main {
    static void verifierAge(int age) {
        if (age < 0) {
            throw new IllegalArgumentException("Âge négatif : " + age);
        }
    }

    static void chargerClasse(String nom) {
        try {
            Class<?> classe = Class.forName(nom); // lève ClassNotFoundException (CHECKED)
            System.out.println("Classe chargée : " + classe.getName());
        } catch (ClassNotFoundException e) {
            System.out.println("Classe introuvable : " + nom);
        }
    }

    public static void main(String[] args) {
        try {
            verifierAge(-5);
        } catch (IllegalArgumentException e) { // unchecked : catch facultatif
            System.out.println("Exception non vérifiée capturée : " + e.getMessage());
        }

        chargerClasse("java.lang.String");
        chargerClasse("ma.uae.ClasseInexistante");

        try {
            int resultat = 10 / 0;
            System.out.println(resultat);
        } catch (ArithmeticException e) {
            System.out.println("Division par zéro : " + e.getMessage());
        }

        System.out.println("Le programme continue normalement.");
    }
}
`,
          expected: `Exception non vérifiée capturée : Âge négatif : -5
Classe chargée : java.lang.String
Classe introuvable : ma.uae.ClasseInexistante
Division par zéro : / by zero
Le programme continue normalement.
`,
          note: '`Class.forName` lève une exception **vérifiée** : sans `try/catch` ni `throws`, le code ne compilerait pas. `IllegalArgumentException` et `ArithmeticException` sont **non vérifiées** : le `catch` est optionnel.'
        }
      ]
    },
    {
      id: 'ch3-exceptions-personnalisees',
      title: 'Écrire ses propres classes d’exception',
      content: `## Pourquoi créer une exception personnalisée ?

Les exceptions standard ne disent pas toujours **quel domaine** a échoué. Une exception métier comme \`SoldeInsuffisantException\` rend le code plus lisible et permet de transporter des **données utiles** (solde actuel, montant demandé…).

## Règles de création

\`\`\`java
// Exception VÉRIFIÉE (checked)
public class SoldeInsuffisantException extends Exception {
    public SoldeInsuffisantException(String message) {
        super(message);
    }
    public SoldeInsuffisantException(String message, Throwable cause) {
        super(message, cause);
    }
}

// Exception NON VÉRIFIÉE (unchecked)
public class AgeInvalideException extends RuntimeException {
    public AgeInvalideException(String message) { super(message); }
}
\`\`\`

- Hériter de **\`Exception\`** → exception **vérifiée** (l’appelant doit \`catch\` ou \`throws\`).
- Hériter de **\`RuntimeException\`** → exception **non vérifiée**.
- Toujours appeler \`super(message)\` (et éventuellement \`super(message, cause)\`) pour conserver le message et la cause.
- Déclarer des constructeurs : \`()\`, \`(String)\`, \`(String, Throwable)\` sont les conventions usuelles.
- Lancer l’exception avec **\`throw new MonException("...");\`**.

:::exam Bonnes pratiques
- Ne **jamais** avaler une exception avec un \`catch\` vide : au minimum, journaliser ou relancer.
- Préférer les exceptions **non vérifiées** pour les erreurs de programmation ou de validation métier simple ; réserver les vérifiées aux erreurs récupérables (E/S, réseau, base de données).
- \`e.getMessage()\` renvoie le message passé à \`super(...)\` ; \`e.getStackTrace()\` aide au débogage.
- Une méthode qui lance une exception **vérifiée** doit la déclarer avec \`throws\` dans sa signature.
:::

:::piege Constructeur sans message
Si votre constructeur personnalisé n’appelle pas \`super(...)\`, \`getMessage()\` renvoie \`null\`. Pensez aussi à conserver la **cause** (\`getCause()\`) lors d’une conversion d’exception.
:::`,
      examples: [
        {
          id: 'ch3-exception-perso-demo',
          title: 'SoldeInsuffisantException : exception métier vérifiée',
          code: `public class Main {
    static class SoldeInsuffisantException extends Exception {
        private final double manquant;

        SoldeInsuffisantException(String message, double manquant) {
            super(message);
            this.manquant = manquant;
        }

        double getManquant() { return manquant; }
    }

    static class Compte {
        private double solde;

        Compte(double soldeInitial) { this.solde = soldeInitial; }

        void retirer(double montant) throws SoldeInsuffisantException {
            if (montant <= 0) {
                throw new IllegalArgumentException("Le montant doit être positif");
            }
            if (montant > solde) {
                throw new SoldeInsuffisantException("Retrait refusé", montant - solde);
            }
            solde -= montant;
            System.out.println("Retrait de " + montant + " effectué. Solde : " + solde);
        }
    }

    public static void main(String[] args) {
        Compte compte = new Compte(500);
        try {
            compte.retirer(200);
            compte.retirer(400);
        } catch (SoldeInsuffisantException e) {
            System.out.println(e.getMessage() + " : il manque " + e.getManquant() + " DH");
        } finally {
            System.out.println("Fin des opérations bancaires.");
        }

        try {
            compte.retirer(-50);
        } catch (SoldeInsuffisantException e) {
            System.out.println("Solde insuffisant : " + e.getMessage());
        } catch (IllegalArgumentException e) {
            System.out.println("Validation : " + e.getMessage());
        }
    }
}
`,
          expected: `Retrait de 200.0 effectué. Solde : 300.0
Retrait refusé : il manque 100.0 DH
Fin des opérations bancaires.
Validation : Le montant doit être positif
`,
          note: 'L’exception **vérifiée** `SoldeInsuffisantException` transporte le montant manquant ; `retirer` la déclare avec `throws`, et `main` la capture. `IllegalArgumentException` (non vérifiée) gère la validation des arguments.'
        }
      ]
    },
    {
      id: 'ch3-string',
      title: 'String immuable vs StringBuilder : performance et bonnes pratiques',
      content: `## String est immuable

Une fois créé, un objet \`String\` **ne change jamais**. Toute « modification » (\`concat\`, \`toUpperCase\`, \`replace\`, \`substring\`, \`trim\`…) crée une **nouvelle chaîne** ; l’original reste intact dans le **pool de chaînes** (*String pool*).

\`\`\`java
String s = "Java";
String s2 = s.toUpperCase(); // s vaut toujours "Java", s2 vaut "JAVA"
\`\`\`

- Les littéraux \`"abc"\` sont **mutualisés** dans le *String pool* : \`"ab" + "c"\` est replié à la compilation.
- \`new String("abc")\` crée volontairement un **nouvel objet** hors pool.
- Comparaison : \`==\` compare les **références**, \`.equals()\` compare le **contenu**. Pour ignorer la casse : \`equalsIgnoreCase()\`.
- Méthodes essentielles : \`length()\`, \`charAt(i)\`, \`substring(a, b)\` (b exclu), \`indexOf()\`, \`contains()\`, \`startsWith()\`, \`endsWith()\`, \`replace()\`, \`split(regex)\`, \`trim()\` / \`strip()\`, \`toUpperCase()\`, \`String.join()\`, \`String.format()\`.

## StringBuilder et StringBuffer

| | \`String\` | \`StringBuilder\` | \`StringBuffer\` |
|---|---|---|---|
| Mutable | Non | **Oui** | **Oui** |
| Thread-safe | Oui (immuable) | Non | **Oui** (synchronisé) |
| Performance concaténation | Faible en boucle | **Rapide** | Rapide mais synchronisé |

\`StringBuilder\` propose \`append()\`, \`insert()\`, \`delete()\`, \`deleteCharAt()\`, \`replace()\`, \`reverse()\`, \`length()\`, \`charAt()\`, \`toString()\`. Il est **non synchronisé** donc plus rapide que \`StringBuffer\` en contexte mono-thread.

:::exam Pièges d’examen
- \`String.length()\` est une **méthode** (avec parenthèses), contrairement à \`tableau.length\`.
- \`substring(1, 4)\` renvoie les caractères d’indice **1, 2, 3** (borne de fin exclue).
- Ne concaténez pas des chaînes dans une **boucle** avec \`+=\` sur de grands volumes : chaque itération crée un nouvel objet. Utilisez \`StringBuilder\`.
- \`"a" + 1 + 2\` donne \`"a12"\`, tandis que \`1 + 2 + "a"\` donne \`"3a"\` (évaluation de gauche à droite).
- \`String\` est **finale** : on ne peut pas l’étendre.
:::

:::astuce Immutabilité = sécurité
L’immuabilité de \`String\` permet de l’utiliser sans risque comme clé de \`HashMap\`, de la partager entre threads et de la mettre en cache dans le *String pool*. C’est aussi pourquoi les \`switch\` sur \`String\` sont sûrs.
:::`,
      examples: [
        {
          id: 'ch3-string-demo',
          title: 'Immuabilité, pool, StringBuilder et découpage',
          code: `public class Main {
    public static void main(String[] args) {
        String s = "Java";
        String s2 = s.toUpperCase();          // crée une nouvelle chaîne
        System.out.println("s = " + s + " ; s2 = " + s2);
        System.out.println("s == \\"Java\\" : " + (s == "Java"));

        String a = "abc";
        String b = "ab" + "c";                 // replié en constante à la compilation
        String c = new String("abc");          // nouvel objet hors pool
        System.out.println("a == b : " + (a == b) + " ; a == c : " + (a == c) + " ; a.equals(c) : " + a.equals(c));

        StringBuilder sb = new StringBuilder("Java");
        sb.append(" ").append(17).append(" LTS !");
        System.out.println("StringBuilder : " + sb);
        System.out.println("Longueur : " + sb.length() + " ; majuscules : " + sb.toString().toUpperCase());
        sb.delete(sb.length() - 2, sb.length()); // retire " !"
        System.out.println("Après delete : " + sb);

        String phrase = "pomme, banane, cerise";
        String[] fruits = phrase.split(", ");
        System.out.println("Nombre de fruits : " + fruits.length + " ; dernier : " + fruits[fruits.length - 1]);
        System.out.println("join : " + String.join(" | ", fruits));
        System.out.println("substring(0, 5) de \\"Java 17\\" : \\"" + "Java 17".substring(0, 5) + "\\"");
    }
}
`,
          expected: `s = Java ; s2 = JAVA
s == "Java" : true
a == b : true ; a == c : false ; a.equals(c) : true
StringBuilder : Java 17 LTS !
Longueur : 13 ; majuscules : JAVA 17 LTS !
Après delete : Java 17 LTS
Nombre de fruits : 3 ; dernier : cerise
join : pomme | banane | cerise
substring(0, 5) de "Java 17" : "Java "
`,
          note: '`a == b` est vrai car `"ab" + "c"` est une **constante** repliée par le compilateur et donc dans le pool. `new String("abc")` crée un objet distinct : `==` est faux mais `equals` est vrai.'
        }
      ]
    },
    {
      id: 'ch3-collections',
      title: 'Collections Framework : List, Set, Map (ArrayList, HashSet, TreeSet, HashMap, TreeMap)',
      content: `## Architecture du Collections Framework

\`\`\`diagram
                    Iterable
                       │
                  Collection          Map (séparée : clé → valeur)
          ┌────────────┼────────────┐   ├── HashMap   (non ordonnée)
          ▼            ▼            ▼   ├── LinkedHashMap (ordre d'insertion)
        List          Set        Queue  └── TreeMap   (triée par clés)
   (doublons,     (sans doublon,   (FIFO)
    ordonnées)     ordre variable)
          │            │
 ArrayList,    HashSet, TreeSet,
 LinkedList    LinkedHashSet
\`\`\`

## List — collection ordonnée, doublons autorisés

\`ArrayList\` (tableau dynamique, accès **O(1)** par indice), \`LinkedList\` (liste chaînée, insertions/suppressions rapides aux extrémités), \`Vector\` (ancienne, synchronisée).
Méthodes : \`add\`, \`add(i, e)\`, \`get(i)\`, \`set(i, e)\`, \`remove(i)\` / \`remove(objet)\`, \`size()\`, \`isEmpty()\`, \`contains()\`, \`indexOf()\`, \`clear()\`.

## Set — aucun doublon

- \`HashSet\` : basé sur le **hachage**, ordre **non garanti** ; \`add\`, \`contains\`, \`remove\` en O(1) moyen.
- \`LinkedHashSet\` : conserve l’**ordre d’insertion**.
- \`TreeSet\` : **trié** selon l’ordre naturel (\`Comparable\`) ou un \`Comparator\` ; opérations en O(log n).

## Map — paires clé → valeur (interface séparée de Collection)

- \`HashMap\` : rapide, ordre non garanti, **une clé \`null\`** possible.
- \`LinkedHashMap\` : ordre d’insertion.
- \`TreeMap\` : trié par clés.
- Méthodes : \`put(k, v)\` (remplace la valeur si la clé existe et renvoie l’ancienne), \`get(k)\`, \`getOrDefault(k, défaut)\`, \`remove(k)\`, \`containsKey(k)\`, \`containsValue(v)\`, \`keySet()\`, \`values()\`, \`entrySet()\`, \`size()\`, \`isEmpty()\`.

\`\`\`java
// Parcours idiomatique d'une Map
for (Map.Entry<String, Integer> e : notes.entrySet()) {
    System.out.println(e.getKey() + " → " + e.getValue());
}
\`\`\`

:::exam Points clés
- \`List\` : **ordonnée**, accepte les **doublons**, accès par **indice**.
- \`Set\` : **pas de doublons** ; \`HashSet\` non trié, \`TreeSet\` trié.
- \`Map\` : **clés uniques** ; \`put\` sur une clé existante **écrase** la valeur.
- Les collections ne stockent que des **objets** : les primitives sont **autoboxées** (\`List<Integer>\` et non \`List<int>\`).
- Pour \`HashSet\` / \`HashMap\`, les clés doivent redéfinir correctement **\`equals()\` et \`hashCode()\`** (sinon doublons et recherches échouent).
:::

:::piege remove ambigu
Sur une \`List<Integer>\`, \`list.remove(2)\` supprime l’élément d’**indice 2**, pas la valeur 2 ! Pour supprimer la valeur, utilisez \`list.remove(Integer.valueOf(2))\` ou \`list.remove((Object) 2)\`. De même, \`TreeSet\` refuse \`null\` (\`NullPointerException\`).
:::`,
      examples: [
        {
          id: 'ch3-collections-demo',
          title: 'List, Set et Map en pratique',
          code: `import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

public class Main {
    public static void main(String[] args) {
        List<String> villes = new ArrayList<>(Arrays.asList("Rabat", "Casablanca", "Fès", "Rabat", "Tanger"));
        System.out.println("Liste : " + villes + " (taille " + villes.size() + ")");
        villes.remove("Rabat"); // retire la première occurrence
        villes.add(1, "Marrakech");
        System.out.println("Après remove/add : " + villes);

        Set<String> uniques = new HashSet<>(villes);
        System.out.println("HashSet : " + uniques.size() + " éléments sans doublon");
        Set<String> tries = new TreeSet<>(villes);
        System.out.println("TreeSet (trié) : " + tries);

        Map<String, Integer> notes = new TreeMap<>(); // trié par clé
        notes.put("Omar", 15);
        notes.put("Salma", 18);
        notes.put("Omar", 17); // remplace la valeur
        System.out.println("Note d'Omar : " + notes.get("Omar"));
        System.out.println("Note absente (défaut) : " + notes.getOrDefault("Yassine", -1));
        System.out.println("Contient Salma : " + notes.containsKey("Salma"));

        for (Map.Entry<String, Integer> e : notes.entrySet()) {
            System.out.println("  " + e.getKey() + " → " + e.getValue());
        }

        Map<String, Integer> frequences = new HashMap<>();
        for (String mot : "java est un langage java simple et java puissant".split(" ")) {
            frequences.merge(mot, 1, Integer::sum);
        }
        System.out.println("Fréquence de 'java' : " + frequences.get("java"));
    }
}
`,
          expected: `Liste : [Rabat, Casablanca, Fès, Rabat, Tanger] (taille 5)
Après remove/add : [Casablanca, Marrakech, Fès, Rabat, Tanger]
HashSet : 5 éléments sans doublon
TreeSet (trié) : [Casablanca, Fès, Marrakech, Rabat, Tanger]
Note d'Omar : 17
Note absente (défaut) : -1
Contient Salma : true
  Omar → 17
  Salma → 18
Fréquence de 'java' : 3
`,
          note: '`remove("Rabat")` supprime la première occurrence (il en restait une autre). `TreeSet` trie alphabétiquement, `TreeMap` trie les clés. La méthode `merge` facilite le comptage de fréquences.'
        }
      ]
    },
    {
      id: 'ch3-generics',
      title: 'Génériques (Generics) : classes, méthodes et bornes',
      content: `## Pourquoi les génériques ?

Avant Java 5, les collections stockaient des \`Object\` : il fallait caster à la lecture et les erreurs de type n’apparaissaient qu’à l’exécution (\`ClassCastException\`). Les **génériques** apportent la **sécurité de typage à la compilation** et suppriment les casts explicites.

\`\`\`java
List<String> noms = new ArrayList<>();
noms.add("Amina");
// noms.add(42);              // erreur de compilation !
String premier = noms.get(0); // pas de cast nécessaire
\`\`\`

## Classe générique et méthode générique

\`\`\`java
public class Boite<T> {          // T = paramètre de type
    private T contenu;
    public void deposer(T contenu) { this.contenu = contenu; }
    public T recuperer() { return contenu; }
}

Boite<String> b = new Boite<>();   // diamond : le type est inféré
b.deposer("Java");
String s = b.recuperer();

public static <T> T premier(List<T> liste) {   // méthode générique
    return liste.isEmpty() ? null : liste.get(0);
}
\`\`\`

## Bornes et wildcards

| Syntaxe | Signification | Usage |
|---|---|---|
| \`<T extends Number>\` | \`T\` doit être \`Number\` ou une sous-classe | Appeler \`doubleValue()\` sur \`T\` |
| \`List<? extends Number>\` | Liste de \`Number\` **ou d’un sous-type** (covariance) | **Lire** des \`Number\` (Producteur → \`extends\`) |
| \`List<? super Integer>\` | Liste d’\`Integer\` **ou d’un super-type** (contravariance) | **Ajouter** des \`Integer\` (Consommateur → \`super\`) |
| \`List<?>\` | N’importe quel type | Lecture seule d’\`Object\` |

**Règle PECS** : **P**roducer **E**xtends, **C**onsumer **S**uper.

## Effacement de type (type erasure)

Les génériques n’existent qu’à la **compilation** : la JVM efface les paramètres de type (remplacés par \`Object\` ou la borne). Conséquences :
- impossible de faire \`new T()\` ou \`new T[10]\` ;
- impossible de tester \`x instanceof List<String>\` ;
- les types de paramètres ne sont pas accessibles à l’exécution (sauf via réflexion) ;
- les types primitifs ne peuvent pas être paramètres : \`List<int>\` est interdit, on utilise \`List<Integer>\`.

:::exam À retenir
- Génériques = **sécurité à la compilation** + **élimination des casts** ; pas de surcoût à l’exécution.
- \`<? extends T>\` : on peut **lire** un \`T\` ; \`<? super T>\` : on peut **écrire** un \`T\`.
- Une classe générique peut avoir plusieurs paramètres : \`Map<K, V>\`, \`Pair<A, B>\`.
- Les tableaux génériques sont interdits (\`new List<String>[10]\` ne compile pas) : utilisez des collections.
:::

:::piege Raw types
Utiliser une collection sans paramètre de type (\`List liste = new ArrayList();\`) désactive les contrôles du compilateur (*raw type*) : vous perdez l’intérêt des génériques et déclenchez des avertissements *unchecked*. Ne mélangez jamais raw types et génériques.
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
          note: '`Boite<String>` n’accepte que des `String`, `Boite<Integer>` que des entiers. `somme` accepte toute liste de `Number` ou sous-type grâce à `? extends Number`, et `ajouterEntiers` accepte `List<Integer>`, `List<Number>` ou `List<Object>` grâce à `? super Integer`.'
        }
      ]
    }
  ]
});
