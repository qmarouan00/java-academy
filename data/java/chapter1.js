window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch1',
  number: 1,
  title: 'Fondamentaux de Java',
  duration: '3 h 30',
  description: 'Maîtriser la plateforme Java (WORA, JDK/JRE/JVM), la syntaxe de base, les types, opérateurs, structures de contrôle, Scanner, tableaux, méthodes et l’outillage Maven.',
  topics: [
    {
      id: 'ch1-histoire',
      title: 'Histoire de Java, WORA et comparaison avec C/C++',
      content: `## L'essentiel

- **Origine (1995)** : créé par **James Gosling** chez Sun Microsystems (*Oak*), racheté par **Oracle** en 2010. Versions **LTS** majeures : Java 8, 11, 17, 21, 25 (module IIDL S5 : JDK récent 21/27).
- **WORA (*Write Once, Run Anywhere*)** : le compilateur \`javac\` produit un **bytecode** (\`.class\`) portable, exécuté par la **JVM** propre à chaque système d’exploitation.
- **Plateformes** : **Java SE** (*Standard Edition*, API de base et applications desktop) vs **Java EE / Jakarta EE** (extension pour applications web et distribuées sur serveur d’applications).
- **Java vs C/C++** : pas de pointeurs explicites, libération automatique de la mémoire par le **Garbage Collector**, héritage simple de classes (+ interfaces multiples), gestion structurée des exceptions.

## Le principe WORA et les plateformes Java

:::diagram
dir: LR
node src "Main.java" [accent]
  sub: Fichier source (texte)
node bytecode "Main.class" [amber]
  sub: Bytecode portable
node os "Windows / Linux / macOS" [green]
  sub: Même bytecode exécuté partout

src -> bytecode : javac
bytecode -> os : JVM
:::

1. Le code source \`.java\` est compilé une seule fois par \`javac\` en **bytecode** (\`.class\`), un format intermédiaire indépendant du processeur.
2. Chaque OS (Windows, Linux, macOS) dispose de sa propre **JVM**, qui interprète et compile à la volée (**JIT**) ce bytecode en code machine natif.
3. **Java SE** fournit les bibliothèques fondamentales (\`java.lang\`, \`java.util\`, \`java.io\`, \`java.sql\`, Swing…). **Java EE** (devenu **Jakarta EE** sous la fondation Eclipse) étend Java SE pour les applications web d’entreprise.

## Java face à C / C++

| Aspect | C / C++ | Java |
|---|---|---|
| Compilation | Code machine natif (à recompiler par OS) | **Bytecode** portable exécuté par la JVM |
| Mémoire | \`malloc/free\`, \`new/delete\` manuels | **Garbage Collector** automatique |
| Pointeurs | Pointeurs explicites et arithmétique | **Références** sécurisées (aucune arithmétique) |
| Héritage | Héritage multiple de classes possible | Héritage simple de classes + **interfaces multiples** |
| Tableaux | Accès hors limites non vérifié | Exception \`ArrayIndexOutOfBoundsException\` |
| Chaînes | Tableaux \`char[]\` / \`std::string\` | Classe \`String\` **immuable** |

:::exam À retenir pour l’examen
- Java combine **compilation** (\`.java\` → \`.class\`) et **exécution sur JVM** (interpréteur + JIT) : il n’est ni purement compilé natif ni purement interprété.
- La mémoire distingue la **pile (*stack*)** pour les variables locales/références et le **tas (*heap*)** pour les objets créés avec \`new\`.
- \`System.gc()\` ne fait que **suggérer** une collecte au Garbage Collector ; la libération réelle est décidée par la JVM.
:::

:::piege Pièges classiques
- Dire que « Java n’a pas besoin de JVM sur la machine cible » : faux, seul le **bytecode** est indépendant de l’OS ; une **JVM** adaptée au système doit être présente.
- Confondre copie de référence (\`b = a\`) et copie d’objet : deux références peuvent pointer vers le **même objet** dans le tas.
:::

:::source Support officiel · CH1 Fondamentaux de Java (Diapo 8)
- assets/java/cours/ch1-p08-java-vs-cpp.webp | Diapo 8 : Comparaison officielle Java face à C / C++
:::`,
      examples: [
        {
          id: 'ch1-hello',
          title: 'Premier programme et partage de références (tas vs pile)',
          code: `public class Main {
    static class Etudiant {
        String nom;
        Etudiant(String nom) { this.nom = nom; }
    }

    public static void main(String[] args) {
        System.out.println("Bonjour, Java — FST Tétouan !");
        Etudiant a = new Etudiant("Amine");
        Etudiant b = a;          // copie de la référence, pas de l'objet
        b.nom = "Amine Benali";
        System.out.println("Via a : " + a.nom);
        System.out.println("Même objet ? " + (a == b));
        b = null;                // l'objet reste accessible via a
        System.out.println("Toujours vivant via a : " + a.nom);
    }
}
`,
          expected: `Bonjour, Java — FST Tétouan !
Via a : Amine Benali
Même objet ? true
Toujours vivant via a : Amine Benali
`,
          note: 'Contrairement aux pointeurs C/C++, les références Java sont sûres. Mettre `b` à `null` ne libère pas l’objet tant que `a` le référence encore : le Garbage Collector ne le récupérera qu’après disparition de toutes ses références.'
        }
      ]
    },
    {
      id: 'ch1-jdk-jre-jvm',
      title: 'JDK, JRE, JVM et structure d’un programme Java',
      content: `## L'essentiel

- **Hiérarchie** : **JDK ⊃ JRE ⊃ JVM**.
  - **JVM** (*Java Virtual Machine*) : exécute le bytecode (ClassLoader, vérificateur, JIT, Garbage Collector).
  - **JRE** (*Java Runtime Environment*) : JVM + bibliothèques standard (suffit pour **exécuter**).
  - **JDK** (*Java Development Kit*) : JRE + outils de développement \`javac\`, \`jar\`, \`javadoc\`, \`jdb\` (indispensable pour **développer et compiler**).
- **Structure d’un fichier source** : \`package\` (optionnel), \`import\`, \`public class NomClasse\` portant le **même nom que le fichier** (\`NomClasse.java\`), et point d’entrée \`public static void main(String[] args)\`.
- **IDE** (IntelliJ IDEA, Eclipse, NetBeans) : intègre vérification syntaxique, auto-complétion, compilation et débogage.

## Architecture JDK / JRE / JVM

:::diagram
type: nested
box jdk "JDK" [accent]
  sub: Outils : javac, java, jar, javadoc, jdb
  box jre "JRE" [green]
    sub: Bibliothèques standard (java.lang, java.util, …)
    box jvm "JVM" [amber]
      sub: ClassLoader · Vérificateur · GC · JIT
:::

| Composant | Contient | Rôle |
|---|---|---|
| **JDK** | JRE + \`javac\`, \`javadoc\`, \`jar\`, \`jdb\` | Développer, compiler et empaqueter |
| **JRE** | JVM + API standard Java SE | Exécuter une application Java déjà compilée |
| **JVM** | Interpréteur bytecode + compilateur JIT + GC | Exécuter les \`.class\` de manière portable et sécurisée |

## Anatomie d’un programme Java

\`\`\`java
package ma.uae.gestion;                // 1. espace de noms (correspond aux dossiers)

public class Main {                    // 2. classe publique = nom du fichier Main.java
    public static void main(String[] args) { // 3. point d'entrée appelé par la JVM
        System.out.println("Bonjour, Java !");
    }
}
\`\`\`

- \`public\` : accessible par la JVM depuis l’extérieur de la classe.
- \`static\` : exécutée sans avoir besoin d’instancier \`Main\`.
- \`void\` : ne retourne aucune valeur à la JVM.
- \`String[] args\` : arguments passés en ligne de commande (\`java Main arg1 arg2\`).

:::exam Règles d’examen
- Compiler : \`javac Main.java\` (requiert le **JDK**) → génère \`Main.class\`.
- Exécuter : \`java Main\` sans l’extension \`.class\` (un **JRE** suffit).
- Un fichier \`.java\` ne peut contenir qu’**une seule classe \`public\`** au niveau racine, et son nom doit correspondre exactement à celui du fichier (sensible à la casse).
:::

:::astuce Depuis Java 11
Oracle ne distribue plus de JRE séparé : on installe un JDK complet (ex. OpenJDK / JDK 21 ou 27) et l’outil \`jlink\` permet, si besoin, de créer un runtime minimal. Pour l’examen, la distinction **JDK ⊃ JRE ⊃ JVM** reste une question classique.
:::

:::source Support officiel · CH1 Fondamentaux de Java (Diapos 10 & 18)
- assets/java/cours/ch1-p10-jdk-jre-jvm.webp | Diapo 10 : Distinction JDK, JRE et JVM
- assets/java/cours/ch1-p18-compilation.webp | Diapo 18 : Du code source .java au bytecode et à l’exécution JVM
:::`,
      examples: [
        {
          id: 'ch1-pipeline-jvm',
          title: 'Simulation du pipeline .java → javac → .class → JVM',
          code: `public class Main {
    static String compiler(String fichierSource) {
        if (!fichierSource.endsWith(".java")) {
            throw new IllegalArgumentException("Extension .java attendue");
        }
        return fichierSource.substring(0, fichierSource.length() - 5) + ".class";
    }

    static void executerSurJvm(String bytecode, String[] osCibles) {
        for (String os : osCibles) {
            System.out.println("  [JVM " + os + "] Chargement -> Vérification -> JIT -> Exécution de " + bytecode);
        }
    }

    public static void main(String[] args) {
        String source = "GestionEtudiants.java";
        String bytecode = compiler(source);
        System.out.println("1. JDK (javac) : " + source + " -> " + bytecode);
        System.out.println("2. Portabilité WORA du même bytecode :");
        executerSurJvm(bytecode, new String[]{"Linux", "Windows", "macOS"});
        System.out.println("3. Arguments reçus par main : " + args.length);
    }
}
`,
          expected: `1. JDK (javac) : GestionEtudiants.java -> GestionEtudiants.class
2. Portabilité WORA du même bytecode :
  [JVM Linux] Chargement -> Vérification -> JIT -> Exécution de GestionEtudiants.class
  [JVM Windows] Chargement -> Vérification -> JIT -> Exécution de GestionEtudiants.class
  [JVM macOS] Chargement -> Vérification -> JIT -> Exécution de GestionEtudiants.class
3. Arguments reçus par main : 0
`,
          note: 'Le même fichier `.class` produit une seule fois par `javac` est exécuté sans recompilation sur Linux, Windows et macOS grâce à la JVM.'
        }
      ]
    },
    {
      id: 'ch1-types',
      title: 'Types primitifs, types référence et opérateurs',
      content: `## L'essentiel

- **8 types primitifs** : \`byte\` (8 bits), \`short\` (16), \`int\` (32, défaut entier), \`long\` (64, suffixe \`L\`), \`float\` (32, suffixe \`f\`), \`double\` (64, défaut décimal), \`char\` (16 bits Unicode), \`boolean\` (\`true\`/\`false\`).
- **Types référence** : \`String\`, tableaux, objets et classes enveloppes (*wrappers* : \`Integer\`, \`Double\`, \`Boolean\`…). Valeur par défaut : \`null\`. Comparaison de contenu avec **\`.equals()\`**, jamais \`==\`.
- **Constantes** : mot-clé \`final\` (\`final double TAUX_TVA = 0.20;\`).
- **Opérateurs clés** : division entière \`7 / 2 == 3\`, modulo \`%\`, court-circuit logique \`&&\` / \`||\`, incrémentation préfixe (\`++a\`) vs postfixe (\`a++\`), ternaire \`cond ? v1 : v2\`.

## Les 8 types primitifs et conversions

| Type | Taille | Plage / usage | Valeur par défaut (attribut) | Exemple |
|---|---|---|---|---|
| \`byte\` | 8 bits | −128 à 127 | \`0\` | \`byte b = 10;\` |
| \`short\` | 16 bits | −32 768 à 32 767 | \`0\` | \`short s = 1000;\` |
| \`int\` | 32 bits | entier standard | \`0\` | \`int age = 21;\` |
| \`long\` | 64 bits | grands entiers | \`0L\` | \`long id = 100_000L;\` |
| \`float\` | 32 bits | décimal simple précision | \`0.0f\` | \`float pi = 3.14f;\` |
| \`double\` | 64 bits | décimal double précision | \`0.0d\` | \`double moy = 12.5;\` |
| \`char\` | 16 bits | caractère Unicode | \`'\\u0000'\` | \`char c = 'A';\` |
| \`boolean\` | 1 bit (JVM) | \`true\` ou \`false\` | \`false\` | \`boolean ok = true;\` |

- **Casting implicite** (élargissement, sans perte) : \`byte → short → int → long → float → double\`.
- **Casting explicite** (rétrécissement, perte possible) : \`(int) 3.99\` donne \`3\` ; \`(double) a / b\` force une division réelle.
- **Autoboxing / Unboxing** : conversion automatique primitif ↔ wrapper (\`Integer x = 15; int y = x;\`).

## Opérateurs essentiels

- **Arithmétiques** : \`+\`, \`-\`, \`*\`, \`/\`, \`%\` (signe du dividende : \`-7 % 3 == -1\`).
- **Affectation composée** : \`+=\`, \`-=\`, \`*=\`, \`/=\`, \`%=\`.
- **Incrémentation** : \`a++\` renvoie l’ancienne valeur puis incrémente ; \`++a\` incrémente puis renvoie la nouvelle valeur.
- **Court-circuit** : avec \`&&\`, si la gauche est \`false\`, la droite n’est **pas évaluée** ; avec \`||\`, si la gauche est \`true\`, la droite n’est pas évaluée.
- **Ternaire** : \`String mention = (note >= 10) ? "Admis" : "Ajourné";\`.

:::exam Points d’examen
- Une **variable locale** n’a pas de valeur par défaut : elle doit être initialisée avant lecture.
- Le débordement d’entier est **silencieux** : \`Integer.MAX_VALUE + 1\` vaut \`-2147483648\` (aucune exception).
- En Java, une condition doit être de type \`boolean\` (impossible d’écrire \`if (1)\` comme en C).
:::

:::piege Pièges classiques
- \`float x = 3.14;\` ne compile pas (car \`3.14\` est un \`double\`) : il faut \`3.14f\`.
- Ne jamais comparer deux \`String\` ou deux \`Integer\` (> 127) avec \`==\` : utilisez toujours \`.equals()\`.
:::`,
      examples: [
        {
          id: 'ch1-types-demo',
          title: 'Division, casting, débordement, wrappers et opérateurs',
          code: `public class Main {
    public static void main(String[] args) {
        int a = 7, b = 2;
        System.out.println("7 / 2 = " + (a / b) + " ; (double) 7 / 2 = " + ((double) a / b));
        System.out.println("7 % 2 = " + (a % b) + " ; -7 % 3 = " + (-7 % 3));

        int c = 5;
        System.out.println("c++ = " + (c++) + " puis c = " + c + " ; ++c = " + (++c));

        boolean securise = (b != 0) && (a / b >= 3);
        boolean courtCircuit = false && (1 / 0 == 0);
        System.out.println("court-circuit = " + courtCircuit + " ; securise = " + securise);

        int max = Integer.MAX_VALUE;
        System.out.println("int max + 1 = " + (max + 1));

        Integer x = 1000, y = 1000;
        String s1 = "IIDL", s2 = new String("IIDL");
        System.out.println("Integer == : " + (x == y) + " ; equals : " + x.equals(y));
        System.out.println("String == : " + (s1 == s2) + " ; equals : " + s1.equals(s2));

        double note = 14.5;
        String statut = (note >= 10) ? "Admis" : "Ajourné";
        System.out.println("Statut (" + note + ") : " + statut);
    }
}
`,
          expected: `7 / 2 = 3 ; (double) 7 / 2 = 3.5
7 % 2 = 1 ; -7 % 3 = -1
c++ = 5 puis c = 6 ; ++c = 7
court-circuit = false ; securise = true
int max + 1 = -2147483648
Integer == : false ; equals : true
String == : false ; equals : true
Statut (14.5) : Admis
`,
          note: 'Notez la division entière (`7 / 2 = 3`), l’évaluation court-circuit de `&&` qui évite la division par zéro, et la différence cruciale entre `==` et `.equals()` sur les types référence.'
        }
      ]
    },
    {
      id: 'ch1-controle',
      title: 'Structures de contrôle et saisie clavier (Scanner)',
      content: `## L'essentiel

- **Conditions** : \`if / else if / else\` (expression booléenne obligatoire) et \`switch\` (accepte \`int\`, \`char\`, \`String\`, \`enum\`). La syntaxe fléchée \`case 1 -> ...\` supprime les oublis de \`break\`.
- **Boucles** : \`for\` (nombre de tours connu), \`while\` (condition testée avant, 0 tour possible), \`do-while\` (testée après, **au moins 1 tour** : idéale pour les menus), \`for-each\` (parcours simplifié).
- **Contrôle de flux** : \`break\` quitte la boucle ou le \`switch\` ; \`continue\` passe à l’itération suivante.
- **Saisie clavier** : \`Scanner sc = new Scanner(System.in)\` avec \`nextLine()\`, \`nextInt()\`, \`nextDouble()\`, \`System.out.printf()\` et \`sc.close()\`.

## Conditions : if/else et switch moderne

\`\`\`java
int note = 14;
if (note >= 16) {
    System.out.println("Très bien");
} else if (note >= 10) {
    System.out.println("Admis");
} else {
    System.out.println("Ajourné");
}

// Switch moderne (Java 14+) : aucun fall-through
String mention = switch (note / 2) {
    case 8, 9, 10 -> "Très bien";
    case 7 -> "Bien";
    case 6 -> "Assez bien";
    case 5 -> "Passable";
    default -> "Ajourné";
};
\`\`\`

## Choisir la bonne boucle

| Boucle | Test de condition | Exécution minimale | Usage typique |
|---|---|---|---|
| \`for (i = 0; i < n; i++)\` | Avant chaque tour | 0 fois | Compteur, parcours par indice |
| \`for (Type x : tab)\` | Automatique | 0 fois | Lecture d’un tableau ou d’une collection |
| \`while (cond)\` | Avant chaque tour | 0 fois | Lecture jusqu’à une sentinelle |
| \`do { ... } while (cond);\` | **Après** le corps | **1 fois** | Menu console répétitif (TD2, TD3, TD4) |

## Entrées/sorties console avec Scanner et printf

| Méthode \`Scanner\` | Ce qu’elle lit | Particularité |
|---|---|---|
| \`next()\` | Un mot (jusqu’au premier espace) | Laisse la fin de ligne dans le tampon |
| \`nextLine()\` | Toute la ligne | Consomme le retour à la ligne |
| \`nextInt()\` / \`nextDouble()\` | Un nombre | **Laisse \`\\n\` dans le tampon** |

:::exam Piège classique Scanner
Mélanger \`nextInt()\` (ou \`nextDouble()\`) puis \`nextLine()\` fait lire une **chaîne vide** au \`nextLine()\` suivant, car le retour à la ligne est resté dans le tampon. Solution : insérer un \`sc.nextLine();\` tampon ou lire tout avec \`nextLine()\` puis convertir avec \`Integer.parseInt(...)\` (technique utilisée dans le TD4 du professeur).
:::

:::piege Fall-through du switch classique
Dans un \`switch\` classique avec \`:\`, oublier \`break;\` exécute tous les cas suivants en cascade. Préférez la syntaxe fléchée \`->\` dès que possible, et prévoyez toujours un cas \`default\`.
:::`,
      examples: [
        {
          id: 'ch1-controle-demo',
          title: 'Scanner, switch expression et boucles sur un relevé étudiant',
          stdin: `Amine Benali
3
14.5
12.0
16.5
`,
          code: `import java.util.Locale;
import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in).useLocale(Locale.ROOT);

        String nom = sc.nextLine();
        int nbNotes = sc.nextInt();
        sc.nextLine(); // consomme le retour à la ligne laissé par nextInt()

        double somme = 0;
        for (int i = 1; i <= nbNotes; i++) {
            double note = sc.nextDouble();
            somme += note;
        }
        double moyenne = somme / nbNotes;

        String mention = switch ((int) moyenne / 2) {
            case 8, 9, 10 -> "Très bien";
            case 7 -> "Bien";
            case 6 -> "Assez bien";
            case 5 -> "Passable";
            default -> "Ajourné";
        };

        System.out.printf(Locale.ROOT, "%s : moyenne = %.2f/20 (%s)%n", nom, moyenne, mention);

        int tours = 0;
        do {
            tours++;
        } while (tours < 1);
        System.out.println("do-while exécuté au moins : " + tours + " fois");
        sc.close();
    }
}
`,
          expected: `Amine Benali : moyenne = 14.33/20 (Bien)
do-while exécuté au moins : 1 fois
`,
          note: 'L’appel `sc.nextLine()` après `nextInt()` vide le retour à la ligne résiduel. `useLocale(Locale.ROOT)` garantit la lecture du point décimal quel que soit le système.'
        }
      ]
    },
    {
      id: 'ch1-tableaux',
      title: 'Tableaux à une et deux dimensions',
      content: `## L'essentiel

- Un tableau est un **objet** de **taille fixe** stockant des éléments de même type, indexés de **\`0\` à \`length - 1\`**.
- \`tableau.length\` est un **attribut** (sans parenthèses), contrairement à \`String.length()\`.
- Tout dépassement d’indice déclenche \`ArrayIndexOutOfBoundsException\` à l’exécution.
- Un **tableau 2D** (\`int[][] grille = new int[3][4]\`) est un **tableau de tableaux** : \`grille.length\` donne le nombre de lignes et \`grille[i].length\` le nombre de colonnes de la ligne \`i\`.
- Classe utilitaire \`java.util.Arrays\` : \`toString\`, \`deepToString\`, \`sort\`, \`copyOf\`, \`equals\`.

## Déclaration, allocation et mémoire

\`\`\`java
int[] notes = new int[4];              // 4 cases initialisées à 0
notes[0] = 12; notes[1] = 15;
int[] direct = {12, 15, 8, 17, 10};    // création + initialisation simultanées

String[] noms = new String[3];         // 3 références initialisées à null !
noms[0] = "Amine";                     // chaque objet est stocké séparément dans le tas
\`\`\`

En mémoire, un tableau de primitifs contient directement les valeurs, tandis qu’un tableau d’objets (\`String[]\`, \`Etudiant[]\`) contient des **références** vers les objets dans le tas (initialisées à \`null\` par défaut).

## Tableaux 2D et copie

\`\`\`java
int[][] matrice = {
    {1, 2, 3},
    {4, 5, 6}
};
for (int i = 0; i < matrice.length; i++) {
    for (int j = 0; j < matrice[i].length; j++) {
        // accès à matrice[i][j]
    }
}
\`\`\`

Affecter \`int[] b = a;\` ne copie **que la référence** : modifier \`b[0]\` modifie aussi \`a[0]\`. Pour obtenir un tableau indépendant, utilisez \`a.clone()\` ou \`Arrays.copyOf(a, a.length)\`.

:::exam À retenir pour l’examen
- \`t.length\` (attribut, pas de parenthèses) vs \`s.length()\` (méthode de \`String\`).
- Valeurs par défaut à l’allocation \`new\` : \`0\` (entiers), \`0.0\` (décimaux), \`false\` (boolean), \`null\` (objets).
- \`for-each\` (\`for (int n : notes)\`) simplifie la lecture, mais ne permet pas de modifier les cases d’un tableau de primitifs.
:::

:::piege Tableau d’objets non initialisés
Écrire \`String[] tab = new String[5]; System.out.println(tab[0].length());\` provoque une \`NullPointerException\` car \`tab[0]\` vaut \`null\` tant qu’aucune chaîne n’y a été affectée.
:::`,
      examples: [
        {
          id: 'ch1-tableaux-demo',
          title: 'Statistiques de notes, copie indépendante et matrice 2D',
          code: `import java.util.Arrays;
import java.util.Locale;

public class Main {
    public static void main(String[] args) {
        int[] notes = {12, 15, 8, 17, 10};
        int somme = 0, max = notes[0];
        for (int n : notes) {
            somme += n;
            if (n > max) max = n;
        }
        System.out.println("Notes : " + Arrays.toString(notes) + " (taille = " + notes.length + ")");
        System.out.printf(Locale.ROOT, "Moyenne = %.2f ; Max = %d%n", (double) somme / notes.length, max);

        int[] copie = Arrays.copyOf(notes, notes.length);
        copie[0] = 20;
        System.out.println("Original[0] = " + notes[0] + " ; Copie[0] = " + copie[0]);

        int[][] grille = {{1, 2, 3}, {4, 5, 6}};
        int[][] transpo = new int[3][2];
        for (int i = 0; i < grille.length; i++) {
            for (int j = 0; j < grille[i].length; j++) {
                transpo[j][i] = grille[i][j];
            }
        }
        System.out.println("Transposée : " + Arrays.deepToString(transpo));
    }
}
`,
          expected: `Notes : [12, 15, 8, 17, 10] (taille = 5)
Moyenne = 12.40 ; Max = 17
Original[0] = 12 ; Copie[0] = 20
Transposée : [[1, 4], [2, 5], [3, 6]]
`,
          note: '`Arrays.copyOf` crée une vraie copie indépendante du tableau : la modification de `copie[0]` laisse `notes[0]` intact. `Arrays.deepToString` affiche proprement un tableau 2D.'
        }
      ]
    },
    {
      id: 'ch1-methodes',
      title: 'Méthodes, paramètres et surcharge',
      content: `## L'essentiel

- **Signature d’une méthode** = **nom + nombre, types et ordre des paramètres** (le type de retour n’en fait pas partie).
- **Surcharge (*overloading*)** : plusieurs méthodes de même nom avec des signatures différentes dans la même classe ; résolue à la **compilation**.
- **Passage de paramètres** : en Java, tout est passé **par valeur** (copie de la valeur pour un primitif ; copie de la **référence** pour un objet ou un tableau).
- \`static\` permet d’appeler une méthode directement sur la classe (\`Calculs.moyenne(notes)\`), sans créer d’instance.

## Déclaration et surcharge

\`\`\`java
public class Calculs {
    public static double moyenne(int[] notes) {
        double somme = 0;
        for (int n : notes) somme += n;
        return somme / notes.length;
    }

    // Surcharge : même nom, paramètres différents (avec coefficients)
    public static double moyenne(int[] notes, double[] coeffs) {
        double num = 0, den = 0;
        for (int i = 0; i < notes.length; i++) {
            num += notes[i] * coeffs[i];
            den += coeffs[i];
        }
        return num / den;
    }

    public static void afficherMention(double moyenne) {
        System.out.println(moyenne >= 10 ? "Admis" : "Ajourné");
    }
}
\`\`\`

## Passage par valeur et récursivité

| Type du paramètre | Ce qui est copié | Effet d’une modification dans la méthode |
|---|---|---|
| Primitif (\`int\`, \`double\`…) | La **valeur** | Aucun effet chez l’appelant |
| Référence (tableau, objet) | La **référence** | Modifier le contenu (\`tab[0] = 99\`) est visible ; réaffecter le paramètre (\`tab = new int[3]\`) ne l’est pas |

- **Varargs** (\`int... valeurs\`) : accepte 0, 1 ou plusieurs arguments, vus comme un tableau ; doit toujours être le **dernier** paramètre.
- **Récursivité** : une méthode qui s’appelle elle-même doit posséder un **cas de base** (\`0! = 1\`) pour éviter \`StackOverflowError\`.

:::exam Surcharge vs Redéfinition
- **Surcharge (*overload*)** : même nom, **paramètres différents**, choix à la **compilation**. Changer uniquement le type de retour provoque une erreur de compilation.
- **Redéfinition (*override*)** : dans une sous-classe, **même signature exacte**, choix à l’**exécution** (polymorphisme, vu au CH2).
:::

:::piege Réaffectation d’une référence en paramètre
Écrire \`void reset(int[] t) { t = new int[]{0, 0}; }\` ne remplace **pas** le tableau de l’appelant : seule la copie locale de la référence est réaffectée.
:::`,
      examples: [
        {
          id: 'ch1-methodes-demo',
          title: 'Surcharge de moyenne, passage par valeur et récursivité',
          code: `import java.util.Arrays;
import java.util.Locale;

public class Main {
    static double moyenne(int[] notes) {
        double s = 0;
        for (int n : notes) s += n;
        return s / notes.length;
    }

    static double moyenne(int[] notes, double[] coeffs) {
        double num = 0, den = 0;
        for (int i = 0; i < notes.length; i++) {
            num += notes[i] * coeffs[i];
            den += coeffs[i];
        }
        return num / den;
    }

    static void modifierPrimitif(int x) { x = 99; }
    static void modifierContenu(int[] t) { t[0] = 20; }
    static void remplacerRef(int[] t) { t = new int[]{0, 0, 0}; }

    static long factorielle(int n) {
        if (n <= 1) return 1;
        return n * factorielle(n - 1);
    }

    public static void main(String[] args) {
        int[] notes = {12, 16, 14};
        double[] coeffs = {1.0, 2.0, 1.0};
        System.out.printf(Locale.ROOT, "Moyenne simple : %.2f%n", moyenne(notes));
        System.out.printf(Locale.ROOT, "Moyenne pondérée : %.2f%n", moyenne(notes, coeffs));

        int x = 5;
        modifierPrimitif(x);
        System.out.println("Primitif après appel : " + x);

        modifierContenu(notes);
        remplacerRef(notes);
        System.out.println("Tableau après appels : " + Arrays.toString(notes));
        System.out.println("0! = " + factorielle(0) + " ; 5! = " + factorielle(5));
    }
}
`,
          expected: `Moyenne simple : 14.00
Moyenne pondérée : 14.50
Primitif après appel : 5
Tableau après appels : [20, 16, 14]
0! = 1 ; 5! = 120
`,
          note: '`moyenne` est surchargée selon ses paramètres. `modifierContenu` modifie le tableau partagé, alors que `remplacerRef` ne change que la copie locale de la référence.'
        }
      ]
    },
    {
      id: 'ch1-maven',
      title: 'Organisation d’un projet Java/Maven et cycle de build',
      content: `## L'essentiel

- **Maven** standardise l’arborescence d’un projet Java, gère automatiquement les dépendances (ex. driver MySQL Connector/J, JUnit, BCrypt) et automatise le build.
- **\`pom.xml\`** (*Project Object Model*) décrit les coordonnées du projet (\`groupId\`, \`artifactId\`, \`version\`), la version de Java et les \`<dependencies>\`.
- **Arborescence standard** : code source dans \`src/main/java\`, ressources dans \`src/main/resources\`, tests dans \`src/test/java\`, artefacts générés dans \`target/\` (exclu de Git via \`.gitignore\`).
- **Cycle de vie** : \`validate → compile → test → package → verify → install → deploy\`. Chaque phase exécute automatiquement toutes les précédentes ; \`mvn clean\` supprime \`target/\`.

## Arborescence standard d’un projet fil rouge

:::diagram
type: tree
- gestion-universitaire/ [accent]
  - pom.xml :: configuration Maven et dépendances
  - .gitignore :: exclut target/ et les fichiers IDE
  - README.md
  - src/
    - main/
      - java/ma/uae/gestion/ :: code source Java
      - resources/ :: fichiers de configuration
    - test/
      - java/ :: tests unitaires JUnit
  - target/ [muted] :: généré par Maven (ne jamais versionner)
:::

## Extrait typique de pom.xml

\`\`\`xml
<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>ma.uae.gestion</groupId>
  <artifactId>gestion-universitaire</artifactId>
  <version>1.0.0</version>

  <properties>
    <maven.compiler.release>21</maven.compiler.release>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  </properties>

  <dependencies>
    <dependency>
      <groupId>com.mysql</groupId>
      <artifactId>mysql-connector-j</artifactId>
      <version>8.0.33</version>
    </dependency>
  </dependencies>
</project>
\`\`\`

## Phases clés du cycle de build

| Phase / commande | Effet |
|---|---|
| \`mvn clean\` | Supprime le dossier \`target/\` |
| \`mvn validate\` | Vérifie la validité du projet et du \`pom.xml\` |
| \`mvn compile\` | Compile \`src/main/java\` vers \`target/classes\` |
| \`mvn test\` | Compile puis exécute les tests unitaires |
| \`mvn package\` | Exécute \`validate → compile → test\` puis génère le \`.jar\` dans \`target/\` |
| \`mvn install\` | Exécute jusqu’à \`package\` puis copie le \`.jar\` dans \`~/.m2/repository\` |

:::exam À retenir pour l’examen
- \`mvn package\` exécute **automatiquement** \`validate\`, \`compile\` et \`test\` avant de créer le JAR.
- Les dépendances sont téléchargées dans le dépôt local \`~/.m2/repository\`.
- Le dossier \`target/\` ne doit **jamais** être versionné dans Git : il est régénéré par Maven.
:::

:::piege Erreurs fréquentes
- Placer un fichier \`.java\` hors de \`src/main/java\` : Maven l’ignore lors de \`mvn compile\`.
- Oublier \`<scope>test</scope>\` sur JUnit : la bibliothèque de test se retrouve inutilement dans le classpath de production.
:::

:::source Support officiel · CH1 Fondamentaux de Java (Diapo 47)
- assets/java/cours/ch1-p47-maven.webp | Diapo 47 : Cycle de build Maven (validate, compile, test, package)
:::`,
      examples: [
        {
          id: 'ch1-maven-demo',
          title: 'Simulateur du cycle de build Maven',
          code: `import java.util.Arrays;
import java.util.List;

public class Main {
    enum Phase {
        VALIDATE("vérifie la structure et le pom.xml"),
        COMPILE("compile src/main/java -> target/classes"),
        TEST("exécute les tests unitaires JUnit"),
        PACKAGE("crée target/gestion-universitaire-1.0.0.jar"),
        INSTALL("installe le JAR dans ~/.m2/repository");

        final String role;
        Phase(String role) { this.role = role; }
    }

    static void executer(String commande) {
        System.out.println("$ " + commande);
        if (commande.contains("clean")) {
            System.out.println("  [clean] suppression de target/");
        }
        String cible = commande.replace("mvn", "").replace("clean", "").trim().toUpperCase();
        List<Phase> phases = Arrays.asList(Phase.values());
        Phase pCible = Phase.valueOf(cible);
        for (Phase p : phases) {
            System.out.println("  [" + p.name().toLowerCase() + "] " + p.role);
            if (p == pCible) break;
        }
    }

    public static void main(String[] args) {
        executer("mvn compile");
        executer("mvn clean package");
    }
}
`,
          expected: `$ mvn compile
  [validate] vérifie la structure et le pom.xml
  [compile] compile src/main/java -> target/classes
$ mvn clean package
  [clean] suppression de target/
  [validate] vérifie la structure et le pom.xml
  [compile] compile src/main/java -> target/classes
  [test] exécute les tests unitaires JUnit
  [package] crée target/gestion-universitaire-1.0.0.jar
`,
          note: 'Les phases Maven s’enchaînent automatiquement dans l’ordre du cycle de vie : `mvn clean package` nettoie `target/`, valide, compile, teste puis génère le JAR.'
        }
      ]
    },
    {
      id: 'ch1-td-examen',
      title: 'TD 1 et exercices type examen : fondamentaux de Java',
      content: `## L'essentiel

:::enonce Série N° 1 (TD 1), Fondamentaux de Java et POO
IIDL S5 · Développement d'Application en JAVA · Faculté des Sciences de Tétouan

### Exercice 1 : Calcul du Prix Brut
Écrire un programme qui calcule le **Prix Brut** (type \`float\`) d'un article à partir du **Prix Net** (type \`float\`) et du pourcentage de **TVA (20 %)** :
- Formule : \`prixBrut = prixNet * (1 + TVA)\` (attention au suffixe \`f\` sur \`0.20f\`).

### Exercice 2 : Maximum entre A et B
Écrire un programme JAVA qui lit deux valeurs entières (\`A\` et \`B\`) au clavier et qui affiche la plus grande des deux valeurs.

### Exercice 3 : Calculateur
Écrire un programme JAVA qui permet de saisir une expression arithmétique composée de :
1. Deux entiers \`A\` et \`B\`.
2. Une opération \`OP\` (\`+\`, \`-\`, \`*\` ou \`/\`).
3. Afficher le résultat selon l'opération demandée (en gérant la division par zéro).

### Exercice 4 : Calcul de la factorielle de N (N!)
Écrire un programme JAVA qui calcule la factorielle : \`N! = 1 * 2 * 3 * ... * (N-1) * N\` d'un entier \`N\`, en respectant \`0! = 1\`.

### Exercice 5 : Gestion des notes
Écrire un programme JAVA qui permet de saisir les notes pour une classe de 05 étudiants, puis affiche la moyenne des notes.

### Exercice 6 : Gestion des Étudiants (Méthodes / Tableaux)
1. Créer une classe \`Etudiant\` avec : \`nom\` (\`String\`), \`age\` (\`int\`), \`moyenne\` (\`double\`).
2. Ajouter un constructeur, \`afficherDetails()\`, et \`estAdmis()\` (\`true\` si \`moyenne >= 10\`).
3. Dans \`main\`, créer plusieurs objets \`Etudiant\`, afficher leurs détails et indiquer s'ils sont admis.

### Exercice 7 : Gestion des employés d'une entreprise
1. Créer une classe \`Employe\` (\`nom\`, \`prenom\`, \`salaire\`) avec constructeur et \`afficherDetails()\`.
2. Créer une classe \`Manager\` héritant de \`Employe\` avec un attribut \`prime\` (\`double\`), un constructeur initialisant tous les attributs et \`afficherDetails()\` redéfinie.
3. Dans \`Main\`, créer un tableau d'employés contenant des \`Employe\` et des \`Manager\`, puis afficher leurs détails.
:::

## Corrigé type : Calculateur et tri décroissant

:::correction TD 1 : Calculateur (Ex. 3) et tri décroissant (TP 6)
### Indice
Utilisez un \`switch (op)\` avec contrôle de \`b == 0\` et conversion \`(double) a / b\` pour la division. Pour la factorielle, partez de \`long res = 1;\` pour que \`0!\` renvoie naturellement \`1\`.

### Corrigé
\`\`\`java
static String calculer(int a, int b, char op) {
    return switch (op) {
        case '+' -> String.valueOf(a + b);
        case '-' -> String.valueOf(a - b);
        case '*' -> String.valueOf(a * b);
        case '/' -> (b == 0) ? "Erreur : division par zéro"
                             : String.format(Locale.ROOT, "%.2f", (double) a / b);
        default  -> "Opération inconnue : " + op;
    };
}
\`\`\`
:::

:::exam Conseils d’examen sur le TD 1
- Pour la **TVA en \`float\`**, déclarez \`final float TAUX_TVA = 0.20f;\` : sans le \`f\`, \`prixNet * 1.20\` est un \`double\` et provoque une erreur de compilation si vous l’affectez à un \`float\`.
- Pour la **factorielle**, vérifiez \`n < 0\` (invalide), initialisez \`long res = 1;\` (ainsi la boucle \`for (int i = 2; i <= n; i++)\` retourne naturellement \`1\` pour \`n = 0\` et \`n = 1\`).
- Pour le **tri décroissant**, un tri par sélection ou à bulles en place est simple à écrire sur papier à l’examen sans rien oublier.
:::

:::astuce Vérification rapide
Testez toujours les **cas limites** : \`0!\`, division par \`0\`, tableau d’une seule note, et division réelle \`(double) a / b\` au lieu de \`a / b\`.
:::

:::source Énoncé officiel · TD 1 Java (FST Tétouan)
- assets/java/tds/td1-java.webp | Feuille officielle du TD N°1 Java (IIDL S5)
:::`,
      examples: [
        {
          id: 'ch1-td1-correction',
          title: 'Corrigé complet TD 1 : Prix Brut, Calculateur, Factorielle et TP 6 Notes',
          code: `import java.util.Locale;

public class Main {
    static final float TAUX_TVA = 0.20f;

    static float calculerPrixBrut(float prixNet) {
        return prixNet * (1.0f + TAUX_TVA);
    }

    static int max(int a, int b) {
        return (a >= b) ? a : b;
    }

    static String calculer(int a, int b, char op) {
        return switch (op) {
            case '+' -> String.valueOf(a + b);
            case '-' -> String.valueOf(a - b);
            case '*' -> String.valueOf(a * b);
            case '/' -> (b == 0) ? "Erreur : division par zéro"
                                 : String.format(Locale.ROOT, "%.2f", (double) a / b);
            default -> "Opération inconnue";
        };
    }

    static long factorielle(int n) {
        if (n < 0) throw new IllegalArgumentException("n doit être >= 0");
        long res = 1;
        for (int i = 2; i <= n; i++) res *= i;
        return res;
    }

    static double moyenne(double[] notes, int n) {
        double s = 0;
        for (int i = 0; i < n; i++) s += notes[i];
        return s / n;
    }

    static void trierDecroissant(double[] notes, int n) {
        for (int i = 0; i < n - 1; i++) {
            int idxMax = i;
            for (int j = i + 1; j < n; j++) {
                if (notes[j] > notes[idxMax]) idxMax = j;
            }
            double tmp = notes[i];
            notes[i] = notes[idxMax];
            notes[idxMax] = tmp;
        }
    }

    public static void main(String[] args) {
        System.out.printf(Locale.ROOT, "Ex1 Prix Brut (150.00 HT) = %.2f TTC%n", calculerPrixBrut(150.0f));
        System.out.println("Ex2 Max(14, 27) = " + max(14, 27));
        System.out.println("Ex3 15 / 4 = " + calculer(15, 4, '/') + " | 15 / 0 = " + calculer(15, 0, '/'));
        System.out.println("Ex4 0! = " + factorielle(0) + " | 6! = " + factorielle(6));

        double[] notes = new double[30];
        double[] saisie = {12.5, 16.0, 9.5, 18.0, 14.0};
        int n = saisie.length;
        System.arraycopy(saisie, 0, notes, 0, n);

        System.out.printf(Locale.ROOT, "Ex5/TP6 Moyenne (%d étudiants) = %.2f%n", n, moyenne(notes, n));
        trierDecroissant(notes, n);
        StringBuilder sb = new StringBuilder("Tri décroissant : ");
        for (int i = 0; i < n; i++) {
            if (i > 0) sb.append(" > ");
            sb.append(String.format(Locale.ROOT, "%.1f", notes[i]));
        }
        System.out.println(sb);
    }
}
`,
          expected: `Ex1 Prix Brut (150.00 HT) = 180.00 TTC
Ex2 Max(14, 27) = 27
Ex3 15 / 4 = 3.75 | 15 / 0 = Erreur : division par zéro
Ex4 0! = 1 | 6! = 720
Ex5/TP6 Moyenne (5 étudiants) = 14.00
Tri décroissant : 18.0 > 16.0 > 14.0 > 12.5 > 9.5
`,
          note: 'Ce programme réunit les exercices 1 à 5 du TD 1 et le TP 6 : constantes `float`, `switch` sécurisé contre la division par zéro, factorielle en `long` avec `0! = 1`, et gestion d’un tableau de 30 notes maximum.'
        }
      ]
    }
  ]
});
