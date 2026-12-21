window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch1',
  number: 1,
  title: 'Fondamentaux de Java',
  duration: '3 h 30',
  description: 'Maîtriser la plateforme Java, la syntaxe de base, les types, les structures de contrôle, les tableaux, les méthodes et l’outillage Maven — le socle indispensable de tout examen Java.',
  topics: [
    {
      id: 'ch1-histoire',
      title: 'Histoire de Java & « Write Once, Run Anywhere »',
      content: `## Naissance et philosophie de Java

Java est un langage **orienté objet**, **fortement typé** et **compilé/interprété**, créé en **1995** par **James Gosling** et son équipe chez **Sun Microsystems** (projet initialement nommé *Oak*). Sun sera racheté par **Oracle** en 2010. Les versions dites **LTS** (*Long Term Support*) — Java 8, 11, 17, 21 — sont les plus utilisées en entreprise et à l’examen.

Le slogan historique **« Write Once, Run Anywhere » (WORA)** signifie qu’un programme compilé une seule fois peut s’exécuter sur n’importe quelle plateforme disposant d’une **JVM** compatible.

## Le principe WORA

:::diagram
Fichier source        Compilation          Exécution
 Main.java   ──javac──▶  Main.class  ──JVM──▶  Windows / Linux / macOS
 (texte)               (bytecode)            (même bytecode portable)
:::

1. Le compilateur **javac** traduit le code source lisible en **bytecode** (fichier \`.class\`), un langage intermédiaire indépendant de la machine.
2. La **JVM** (*Java Virtual Machine*) charge ce bytecode, le vérifie, puis l’exécute sur la plateforme cible (interprétation + compilation **JIT**).
3. Seule la **JVM est spécifique** à chaque système d’exploitation ; le bytecode, lui, est identique partout.

> La portabilité de Java vient du **bytecode**, pas du langage source ni du compilateur.

:::exam À retenir pour l’examen
- Java n’est pas purement interprété : c’est **compilation en bytecode** puis **exécution par la JVM** (avec compilation JIT à la volée).
- Le fichier produit par \`javac\` a l’extension \`.class\` ; le fichier source a l’extension \`.java\`.
- Le nom du fichier \`.java\` doit correspondre au nom de la classe \`public\` qu’il contient.
:::

:::piege Pièges classiques
- Dire « Java s’exécute directement sur le processeur » : faux, il s’exécute sur la **JVM**.
- Confondre **indépendance de la plateforme** (vraie pour le bytecode) et **absence de JVM** : une JVM doit être installée pour chaque OS/architecture.
:::`,
      examples: [
        {
          id: 'ch1-hello',
          title: 'Hello World — premier programme Java',
          code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Bonjour depuis Java !");
        System.out.println("1 + 2 = " + (1 + 2));
    }
}
`,
          expected: `Bonjour depuis Java !
1 + 2 = 3
`,
          note: 'La méthode `main` est le **point d’entrée** de toute application Java : sa signature `public static void main(String[] args)` est imposée par la JVM.'
        }
      ]
    },
    {
      id: 'ch1-jdk-jre-jvm',
      title: 'JDK vs JRE vs JVM : architecture de la plateforme',
      content: `## Trois briques emboîtées

| Élément | Rôle | Contenu principal |
|---|---|---|
| **JVM** | Exécuter le bytecode | Chargeur de classes, vérificateur, interpréteur, compilateur JIT, ramasse-miettes |
| **JRE** | Exécuter une application | **JVM + bibliothèques standard** (\`java.lang\`, \`java.util\`, \`java.io\`…) |
| **JDK** | Développer **et** exécuter | **JRE + outils de développement** : \`javac\`, \`java\`, \`jar\`, \`javadoc\`, \`jdb\`… |

**Relation d’inclusion :** JDK ⊃ JRE ⊃ JVM.

:::diagram
┌──────────────────────────── JDK ────────────────────────────┐
│  Outils : javac, jar, javadoc, jdb, jshell                  │
│  ┌──────────────────────── JRE ─────────────────────────┐   │
│  │  Bibliothèques standard (API Java)                    │   │
│  │  ┌──────────────── JVM ────────────────┐             │   │
│  │  │ ClassLoader · Mémoire · GC · JIT    │             │   │
│  │  └────────────────────────────────────┘             │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
:::

## Rôle détaillé de la JVM

- **ClassLoader** : recherche et charge les classes \`.class\` à la demande.
- **Vérificateur de bytecode** : contrôle la sécurité et la validité du code (pas d’accès mémoire illégal).
- **Gestion de la mémoire** : pile (*stack*) pour les appels et variables locales, tas (*heap*) pour les objets.
- **Garbage Collector (GC)** : libère automatiquement les objets devenus inaccessibles.
- **JIT (Just-In-Time)** : compile à la volée le bytecode fréquemment exécuté en code machine natif pour accélérer l’exécution.

:::exam Règle de l’examen
- Pour **compiler** un fichier \`.java\`, il faut un **JDK** (commande \`javac\`).
- Pour **exécuter** un fichier \`.class\`, un **JRE** suffit (commande \`java\`).
- Le JDK contient le JRE, qui contient la JVM : installer le JDK couvre tous les besoins.
:::

:::astuce Depuis Java 11
Oracle ne distribue plus de JRE séparé : on installe un JDK et l’on peut produire une image d’exécution allégée avec l’outil \`jlink\`. Pour un examen, retenez surtout la hiérarchie **JDK ⊃ JRE ⊃ JVM** et le rôle de chaque outil.
:::`,
      examples: [
        {
          id: 'ch1-runtime-info',
          title: 'Inspecter la JVM qui exécute le programme',
          code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Spécification Java : " + System.getProperty("java.specification.name"));
        System.out.println("Version du runtime : " + System.getProperty("java.version"));
        System.out.println("Éditeur : " + System.getProperty("java.vendor"));
        System.out.println("Système : " + System.getProperty("os.name") + " (" + System.getProperty("os.arch") + ")");
        System.out.println("Processeurs disponibles : " + Runtime.getRuntime().availableProcessors());
    }
}
`,
          note: 'La sortie **varie selon la machine et la version du JDK** (locale ou Judge0) : c’est justement la preuve que le même bytecode s’adapte à chaque environnement grâce à la JVM.'
        }
      ]
    },
    {
      id: 'ch1-java-vs-cpp',
      title: 'Java vs C/C++ : pointeurs, mémoire et garbage collector',
      content: `## Différences essentielles

| Aspect | C / C++ | Java |
|---|---|---|
| Pointeurs | Pointeurs explicites, arithmétique de pointeurs | **Pas de pointeurs** : uniquement des **références** sûres |
| Allocation | \`malloc\` / \`new\` | \`new\` uniquement (objets sur le **tas**) |
| Libération | \`free\` / \`delete\` manuels | **Garbage Collector** automatique |
| Accès hors limites | Comportement indéfini | Exception \`ArrayIndexOutOfBoundsException\` |
| Héritage multiple | Possible entre classes | Seulement via **interfaces** |
| Surcharge d’opérateurs | Oui | Non |
| Compilation | Code machine natif | **Bytecode** exécuté par la JVM |
| Chaînes | Tableaux de caractères / \`std::string\` | Classe \`String\` **immuable** |

## Gestion de la mémoire en Java

- **Stack (pile)** : variables locales de type primitif et **références** vers les objets ; organisée en cadres d’appels de méthodes.
- **Heap (tas)** : tous les **objets** créés avec \`new\` et les tableaux ; partagé entre threads ; nettoyé par le GC.
- **Garbage Collector** : libère les objets qui ne sont **plus référencés** (algorithme générationnel : *Young / Old generation*, *mark & sweep*, compactage).
- \`System.gc()\` ne fait que **suggérer** une collecte : la JVM décide librement.

:::exam Notions clés
- En Java, **pas d’arithmétique de pointeurs** ni de \`delete\` : la sécurité mémoire est garantie par la JVM.
- Les objets sont **toujours passés par référence** (la référence est copiée) ; les primitives sont passées **par valeur**.
- Le GC ne peut pas libérer un objet encore référencé : les « fuites mémoire » en Java viennent d’un **code applicatif** qui conserve inutilement des références (listes, caches, écouteurs).
:::

:::piege Piège d’examen
\`System.gc()\` **ne garantit pas** que l’objet est détruit immédiatement. \`finalize()\` est déprécié depuis Java 9 : on ne l’utilise plus pour libérer des ressources (préférer \`try-with-resources\` / \`AutoCloseable\`).
:::`,
      examples: [
        {
          id: 'ch1-references',
          title: 'Références, partage d’objet et ramasse-miettes',
          code: `public class Main {
    static class Etudiant {
        String nom;
        Etudiant(String nom) { this.nom = nom; }
    }

    public static void main(String[] args) {
        Etudiant a = new Etudiant("Amina");
        Etudiant b = a;              // copie de la RÉFÉRENCE, pas de l'objet
        b.nom = "Amina B.";
        System.out.println("Via a : " + a.nom);   // même objet

        b = null;                    // l'objet reste accessible via a
        System.gc();                 // simple suggestion au GC
        System.out.println("Via a après b = null : " + a.nom);
        System.out.println("a est-elle non nulle ? " + (a != null));
    }
}
`,
          expected: `Via a : Amina B.
Via a après b = null : Amina B.
a est-elle non nulle ? true
`,
          note: '`a` et `b` sont deux **références** vers le même objet. Mettre `b` à `null` ne détruit pas l’objet tant que `a` pointe encore dessus.'
        }
      ]
    },
    {
      id: 'ch1-types',
      title: 'Types primitifs vs types référence',
      content: `## Les 8 types primitifs

| Type | Taille | Valeur par défaut | Exemple | Remarque |
|---|---|---|---|---|
| \`byte\` | 8 bits | \`0\` | \`byte b = 127;\` | −128 à 127 |
| \`short\` | 16 bits | \`0\` | \`short s = 32000;\` | −32 768 à 32 767 |
| \`int\` | 32 bits | \`0\` | \`int n = 2_000_000;\` | type entier par défaut |
| \`long\` | 64 bits | \`0L\` | \`long l = 10_000_000_000L;\` | suffixe \`L\` obligatoire |
| \`float\` | 32 bits | \`0.0f\` | \`float f = 3.14f;\` | suffixe \`f\` obligatoire |
| \`double\` | 64 bits | \`0.0d\` | \`double d = 3.14;\` | réel par défaut |
| \`char\` | 16 bits | \`'\\u0000'\` | \`char c = 'A';\` | Unicode, entre quotes simples |
| \`boolean\` | — | \`false\` | \`boolean ok = true;\` | uniquement \`true\` / \`false\` |

## Types référence

Les types **référence** désignent des objets stockés dans le tas : \`String\`, tableaux, classes personnalisées, interfaces, classes **enveloppes** (\`Integer\`, \`Double\`, \`Character\`…). Leur valeur par défaut est \`null\`. Une variable locale doit être **initialisée avant usage**, contrairement à un attribut de classe (qui reçoit sa valeur par défaut).

- **Autoboxing** : conversion automatique primitive → wrapper (\`Integer i = 5;\`).
- **Unboxing** : wrapper → primitive (\`int n = i;\`).
- **\`==\`** compare les valeurs pour les primitives, mais les **références** pour les objets.
- **\`.equals()\`** compare le **contenu** (pour \`String\`, \`Integer\`, etc.).

## Conversions (casting)

- **Élargissement** (implicite, sans perte) : \`byte → short → int → long → float → double\`, et \`char → int\`.
- **Rétrécissement** (explicite, avec risque de perte) : \`(int) 3.99\` donne \`3\` ; \`(byte) 200\` déborde.
- La division de deux \`int\` est une **division entière** : \`7 / 2\` vaut \`3\`.

:::exam Formules à connaître
- \`int\` max = 2 147 483 647 ; \`int\` max + 1 **déborde** vers −2 147 483 648 (pas d’exception !).
- Portée de \`byte\` : −128 à **127**.
- \`char\` est un type numérique non signé de 16 bits : \`'A' + 1\` vaut \`66\`, \`(char) 66\` vaut \`'B'\`.
:::

:::piege Piège d’examen
Ne comparez **jamais** deux chaînes avec \`==\` : utilisez \`s1.equals(s2)\`. Le cache de \`Integer\` (valeurs de −128 à 127) peut rendre \`==\` vrai pour de petites valeurs, ce qui rend le bug encore plus trompeur.
:::`,
      examples: [
        {
          id: 'ch1-types-demo',
          title: 'Débordement, division, char, wrappers et String',
          code: `public class Main {
    public static void main(String[] args) {
        int max = 2_147_483_647;
        System.out.println("int max + 1 = " + (max + 1));

        int division = 7 / 2;
        double reel = 7 / 2.0;
        System.out.println("7 / 2 = " + division + " ; 7 / 2.0 = " + reel);

        char lettre = 'A';
        System.out.println("code de 'A' = " + (int) lettre + " ; suivante = " + (char) (lettre + 1));

        byte b = 127;          // b = b + 1 provoquerait une erreur de compilation (int -> byte)
        b++;
        System.out.println("byte 127 + 1 = " + b);

        Integer x = 1000, y = 1000;
        System.out.println("Integer 1000 == 1000 : " + (x == y));
        System.out.println("Integer equals : " + x.equals(y));

        String s1 = "java", s2 = new String("java");
        System.out.println("s1 == s2 : " + (s1 == s2) + " ; s1.equals(s2) : " + s1.equals(s2));
    }
}
`,
          expected: `int max + 1 = -2147483648
7 / 2 = 3 ; 7 / 2.0 = 3.5
code de 'A' = 65 ; suivante = B
byte 127 + 1 = -128
Integer 1000 == 1000 : false
Integer equals : true
s1 == s2 : false ; s1.equals(s2) : true
`,
          note: 'Le **débordement** est silencieux en Java : aucune exception n’est levée. Notez aussi que `byte b = 127; b++;` compile (affectation avec opérateur) et déborde à −128.'
        }
      ]
    },
    {
      id: 'ch1-operateurs',
      title: 'Opérateurs : arithmétiques, relationnels, logiques, ternaires et bitwise',
      content: `## Les familles d’opérateurs

| Famille | Opérateurs | Exemple |
|---|---|---|
| Arithmétiques | \`+\` \`-\` \`*\` \`/\` \`%\` | \`17 % 5\` → \`2\` |
| Incrémentation | \`++\` \`--\` | \`a++\` (post) vs \`++a\` (pré) |
| Relationnels | \`==\` \`!=\` \`<\` \`<=\` \`>\` \`>=\` | \`age >= 18\` → \`boolean\` |
| Logiques | \`&&\` \`\\|\\|\` \`!\` | court-circuit |
| Logiques bit à bit | \`&\` \`\\|\` \`^\` \`~\` | non court-circuit |
| Ternaire | \`condition ? valeurSiVrai : valeurSiFaux\` | \`max = a > b ? a : b\` |
| Décalage | \`<<\` \`>>\` \`>>>\` | \`x << 1\` = ×2 ; \`>>>\` décalage **non signé** |
| Affectation | \`=\` \`+=\` \`-=\` \`*=\` \`/=\` \`%=\` | \`somme += 5\` |

## Incrémentation préfixe / postfixe

- \`a++\` renvoie la valeur **avant** l’incrémentation, puis incrémente \`a\`.
- \`++a\` incrémente d’abord, puis renvoie la nouvelle valeur.

## Court-circuit logique

Avec \`&&\`, si l’opérande gauche est \`false\`, l’opérande droit n’est **pas évalué**. Avec \`||\`, si la gauche est \`true\`, la droite n’est pas évaluée. Les opérateurs \`&\` et \`|\` évaluent **toujours** les deux opérandes.

:::exam Priorités et pièges
- Ordre de priorité (simplifié) : \`++\`/\`--\` et parenthèses → \`*\` \`/\` \`%\` → \`+\` \`-\` → décalages → relationnels → \`==\` \`!=\` → \`&\` → \`^\` → \`|\` → \`&&\` → \`||\` → ternaire → affectations. En cas de doute : **mettez des parenthèses**.
- \`>>\` conserve le bit de signe (pour un négatif, le résultat reste négatif) ; \`>>>\` insère des zéros à gauche.
- Le résultat d’une comparaison est toujours un \`boolean\` : pas de conversion implicite entier ↔ booléen en Java (contrairement au C).
- \`%\` avec des négatifs suit le signe du dividende : \`-7 % 3\` vaut \`-1\`.
:::`,
      examples: [
        {
          id: 'ch1-operateurs-demo',
          title: 'Incréments, court-circuit, décalages et ternaire',
          code: `public class Main {
    public static void main(String[] args) {
        int a = 5;
        System.out.println("a++ = " + (a++) + ", a = " + a);
        System.out.println("++a = " + (++a) + ", a = " + a);
        System.out.println("17 % 5 = " + (17 % 5) + " ; -7 % 3 = " + (-7 % 3));

        boolean courtCircuit = false && (1 / 0 == 0); // la division n'est jamais évaluée
        System.out.println("false && (1/0 == 0) = " + courtCircuit);

        int n = -8;
        System.out.println("-8 >> 1 = " + (n >> 1) + " ; -8 >>> 1 = " + (n >>> 1));

        int max = (a > 5) ? 100 : 0;
        System.out.println("ternaire : " + max);

        int bits = 0b1010; // 10
        System.out.println("0b1010 & 0b1100 = " + (bits & 0b1100));
        System.out.println("1 << 4 = " + (1 << 4));
    }
}
`,
          note: 'Avec `&` au lieu de `&&`, l’expression `false & (1/0 == 0)` évaluerait la division et lèverait une `ArithmeticException`. C’est tout l’intérêt du **court-circuit** de `&&` et `||`.',
          expected: `a++ = 5, a = 6
++a = 7, a = 7
17 % 5 = 2 ; -7 % 3 = -1
false && (1/0 == 0) = false
-8 >> 1 = -4 ; -8 >>> 1 = 2147483644
ternaire : 100
0b1010 & 0b1100 = 8
1 << 4 = 16
`
        }
      ]
    },
    {
      id: 'ch1-controle',
      title: 'Structures de contrôle : if-else, switch, for, while, do-while',
      content: `## Tests conditionnels

- \`if (condition) { ... } else if (condition) { ... } else { ... }\` : la condition doit être un \`boolean\`.
- **\`switch\` classique** : accepte \`byte\`, \`short\`, \`char\`, \`int\`, leurs wrappers, \`String\` (Java 7+) et \`enum\`. Sans \`break\`, les cas suivants s’exécutent (**fall-through**).
- **\`switch\` expression** (Java 14+) : syntaxe fléchée \`case X -> valeur;\`, pas de fall-through, doit être **exhaustif** (\`default\` ou tous les cas d’un enum).

\`\`\`java
// Switch classique : attention au break !
switch (jour) {
    case 1:
        System.out.println("Lundi");
        break;
    case 2:
        System.out.println("Mardi");
        break;
    default:
        System.out.println("Autre jour");
}

// Switch expression (Java 14+) : plus concis et sans fall-through
String type = switch (nombre % 2) {
    case 0 -> "pair";
    default -> "impair";
};
\`\`\`

## Boucles

| Boucle | Quand l’utiliser | Particularité |
|---|---|---|
| \`for (init ; condition ; miseÀJour)\` | Nombre d’itérations connu | Les 3 parties sont optionnelles |
| \`for (Type x : collection)\` | Parcourir un tableau / une collection | Lecture seule sur la variable de boucle |
| \`while (condition)\` | Répéter tant que la condition est vraie | Peut ne jamais s’exécuter |
| \`do { ... } while (condition);\` | Au moins une exécution | **S’exécute au moins une fois** |

\`break\` sort de la boucle (ou du \`switch\`) ; \`continue\` passe à l’itération suivante.

:::exam À mémoriser
- \`switch\` fonctionne avec \`String\` et \`enum\` : très souvent demandé en QCM.
- Un \`case\` sans \`break\` provoque un **fall-through** (exécution en cascade).
- Dans un \`for-each\`, modifier la variable de boucle ne modifie pas le tableau pour les primitives.
- \`while (false)\` n’exécute jamais le corps ; \`do { ... } while (false);\` l’exécute **une fois**.
:::

:::piege Boucle infinie
Vérifiez toujours la **mise à jour** de la variable de condition dans un \`while\` et la **condition d’arrêt** d’un \`for\`. En cas de boucle infinie, le playground interrompt le programme au bout du délai maximal.
:::`,
      examples: [
        {
          id: 'ch1-controle-demo',
          title: 'FizzBuzz avec switch expression, while et for-each',
          code: `public class Main {
    public static void main(String[] args) {
        for (int i = 1; i <= 15; i++) {
            String type = switch (i % 15) {
                case 0 -> "FizzBuzz";
                case 3, 6, 9, 12 -> "Fizz";
                case 5, 10 -> "Buzz";
                default -> String.valueOf(i);
            };
            System.out.print(type + (i < 15 ? " | " : "\\n"));
        }

        int n = 1234, somme = 0;
        while (n > 0) {
            somme += n % 10;
            n /= 10;
        }
        System.out.println("Somme des chiffres de 1234 = " + somme);

        int k = 0;
        do {
            k++;
        } while (k < 3);
        System.out.println("do-while : k = " + k);

        int[] notes = {12, 8, 17, 5};
        int total = 0;
        for (int note : notes) total += note;
        System.out.println("Total des notes = " + total);
    }
}
`,
          expected: `1 | 2 | Fizz | 4 | Buzz | Fizz | 7 | 8 | Fizz | Buzz | 11 | Fizz | 13 | 14 | FizzBuzz
Somme des chiffres de 1234 = 10
do-while : k = 3
Total des notes = 42
`
        }
      ]
    },
    {
      id: 'ch1-scanner',
      title: 'Entrée utilisateur avec java.util.Scanner',
      content: `## Lire les données de l’utilisateur

La classe \`Scanner\` (paquet \`java.util\`) lit des données formatées depuis \`System.in\`, un fichier ou une chaîne.

\`\`\`java
import java.util.Scanner;

Scanner sc = new Scanner(System.in);
String nom = sc.nextLine();      // ligne complète
int age = sc.nextInt();          // entier
double note = sc.nextDouble();   // réel
String mot = sc.next();          // premier mot (séparé par un espace)
boolean ok = sc.nextBoolean();   // true / false
if (sc.hasNextInt()) { ... }     // tester avant de lire
sc.close();                      // libérer la ressource
\`\`\`

| Méthode | Lit | Arrêt |
|---|---|---|
| \`next()\` | Un **mot** | Au prochain espace / retour à la ligne |
| \`nextLine()\` | Une **ligne complète** | Au retour à la ligne (consommé) |
| \`nextInt()\`, \`nextDouble()\`… | Un nombre | Sans consommer le retour à la ligne |
| \`hasNext()\`, \`hasNextInt()\` | Teste la disponibilité | — |

## Le piège du nextInt() suivi de nextLine()

\`nextInt()\` lit le nombre mais **laisse le caractère de fin de ligne** dans le tampon. Le \`nextLine()\` suivant lit alors une chaîne vide. Solution : ajouter un \`sc.nextLine()\` « tampon » juste après \`nextInt()\`/\`nextDouble()\`.

:::exam Bonnes pratiques
- Toujours **importer** \`java.util.Scanner\` (ou \`import java.util.*;\`).
- En cas de saisie invalide, \`nextInt()\` lève \`InputMismatchException\` ; en l’absence de donnée, \`NoSuchElementException\`.
- \`nextLine()\` peut renvoyer une chaîne vide si le tampon contient déjà un retour à la ligne.
- Pensez à fournir l’**entrée standard** dans l’onglet Console du playground : une valeur par ligne.
:::`,
      examples: [
        {
          id: 'ch1-scanner-demo',
          title: 'Fiche étudiant lue au clavier',
          stdin: `Amina
20
15.456
Casablanca
`,
          code: `import java.util.Locale;
import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        System.out.print("Nom : ");
        String nom = sc.nextLine();

        System.out.print("Âge : ");
        int age = sc.nextInt();
        sc.nextLine(); // consomme le retour à la ligne laissé par nextInt()

        System.out.print("Moyenne : ");
        double moyenne = sc.nextDouble();
        sc.nextLine(); // consomme le retour à la ligne laissé par nextDouble()

        System.out.print("Ville : ");
        String ville = sc.nextLine().trim();

        System.out.printf(Locale.ROOT, "%s (%d ans, %s) — moyenne : %.2f%n", nom, age, ville, moyenne);
        System.out.println("Majeur : " + (age >= 18));
        sc.close();
    }
}
`,
          expected: `Nom : Âge : Moyenne : Ville : Amina (20 ans, Casablanca) — moyenne : 15.46
Majeur : true
`,
          note: 'Les quatre valeurs de l’**entrée standard** sont lues dans l’ordre : `Amina`, `20`, `15.456`, `Casablanca`. Les appels `print` n’ajoutent pas de retour à la ligne, d’où les libellés regroupés sur la première ligne de la sortie.'
        }
      ]
    },
    {
      id: 'ch1-tableaux',
      title: 'Tableaux à une et deux dimensions',
      content: `## Tableaux 1D

\`\`\`java
int[] t = new int[5];              // 5 entiers initialisés à 0
int[] notes = {14, 9, 17, 6, 11};  // initialisation littérale
String[] noms = new String[3];     // 3 références null
int n = notes.length;              // length est un ATTRIBUT (sans parenthèses)
\`\`\`

- Les indices vont de **\`0\` à \`length - 1\`** ; sinon \`ArrayIndexOutOfBoundsException\`.
- Un tableau est un **objet** : sa variable est une référence ; l’affecter à une autre variable **partage** le même tableau (\`clone()\` ou \`Arrays.copyOf\` pour copier).
- Valeurs par défaut : \`0\` pour les entiers, \`0.0\` pour les réels, \`false\`, \`'\\u0000'\`, \`null\` pour les objets.
- Parcours : \`for (int i = 0; i < t.length; i++)\` ou \`for (int x : t)\` (for-each, lecture seule).

## Tableaux 2D

En Java, un tableau 2D est un **tableau de tableaux** (\`int[][] m = new int[3][4];\`). Les lignes peuvent avoir des longueurs différentes (**tableau dentelé** / *jagged*) :

\`\`\`java
int[][] m = {
    {1, 2, 3},
    {4, 5, 6}
};
m.length      // 2 (nombre de lignes)
m[0].length   // 3 (nombre de colonnes de la ligne 0)
\`\`\`

## Outils utiles : java.util.Arrays

\`Arrays.toString(t)\` (1D), \`Arrays.deepToString(m)\` (2D), \`Arrays.sort(t)\`, \`Arrays.fill(t, v)\`, \`Arrays.copyOf(t, n)\`, \`Arrays.equals(a, b)\`.

:::exam À retenir
- \`length\` est un **champ**, pas une méthode : écrivez \`t.length\`, jamais \`t.length()\` (réservé à \`String\`).
- Un tableau de taille \`n\` possède \`n\` éléments d’indice \`0..n-1\` : l’indice \`n\` provoque une exception.
- \`int[] a = b;\` copie la **référence** ; \`int[] a = b.clone();\` crée une copie indépendante.
- \`String.length()\` est une **méthode** ; \`tableau.length\` est un **attribut**.
:::

:::piege Tableau d’objets
\`new String[3]\` crée un tableau de 3 références \`null\` : il faut ensuite créer chaque objet (\`noms[0] = "Amina";\`). Un tableau de tableaux \`new int[3][]\` n’alloue pas les lignes : il faut faire \`m[0] = new int[4];\` etc.
:::`,
      examples: [
        {
          id: 'ch1-tableaux-demo',
          title: 'Statistiques et transposition d’une matrice',
          code: `import java.util.Arrays;
import java.util.Locale;

public class Main {
    public static void main(String[] args) {
        int[] notes = {14, 9, 17, 6, 11, 12};
        int somme = 0;
        for (int n : notes) somme += n;
        System.out.println("Notes : " + Arrays.toString(notes));
        System.out.printf(Locale.ROOT, "Moyenne : %.2f%n", (double) somme / notes.length);

        int[][] matrice = {
            {1, 2, 3},
            {4, 5, 6}
        };
        int[][] transpo = new int[3][2];
        for (int i = 0; i < matrice.length; i++) {
            for (int j = 0; j < matrice[i].length; j++) {
                transpo[j][i] = matrice[i][j];
            }
        }
        System.out.println("Transposée : " + Arrays.deepToString(transpo));

        int[] copie = notes.clone();
        copie[0] = 0;
        System.out.println("Original : " + notes[0] + " ; copie modifiée : " + copie[0]);

        int max = notes[0];
        for (int i = 1; i < notes.length; i++) {
            if (notes[i] > max) max = notes[i];
        }
        System.out.println("Note maximale : " + max);
    }
}
`,
          expected: `Notes : [14, 9, 17, 6, 11, 12]
Moyenne : 11.50
Transposée : [[1, 4], [2, 5], [3, 6]]
Original : 14 ; copie modifiée : 0
Note maximale : 17
`
        }
      ]
    },
    {
      id: 'ch1-methodes',
      title: 'Méthodes : déclaration, paramètres et surcharge',
      content: `## Déclaration d’une méthode

\`\`\`java
[modificateurs] typeRetour nomMethode(type1 param1, type2 param2) {
    // corps
    return valeur; // obligatoire si typeRetour != void
}
\`\`\`

- La **signature** d’une méthode est son **nom + la liste des types de ses paramètres** (le type de retour n’en fait pas partie).
- Une méthode \`void\` ne renvoie rien ; une méthode non \`void\` doit renvoyer une valeur sur **tous les chemins**.
- Une méthode \`static\` appartient à la **classe** et peut être appelée sans créer d’objet (\`Math.max(2, 3)\`).

## Surcharge (overloading)

La **surcharge** permet d’avoir plusieurs méthodes de **même nom** dans une même classe, à condition que leurs **paramètres** diffèrent (nombre, types ou ordre). Le choix est fait à la **compilation** selon les arguments.

\`\`\`java
int somme(int a, int b)         { return a + b; }
double somme(double a, double b) { return a + b; }
int somme(int... valeurs)        { /* varargs : 0, 1 ou plusieurs int */ }
\`\`\`

**Interdit** : deux méthodes qui ne diffèrent que par le type de retour ou par le nom des paramètres.

## Passage des paramètres : toujours par valeur

Java passe **toujours les arguments par valeur** :
- pour un **primitive**, la méthode reçoit une copie de la valeur → la modifier n’affecte pas l’appelant ;
- pour un **objet**, la méthode reçoit une copie de la **référence** → elle peut modifier l’état de l’objet ou un élément de tableau, mais **réaffecter** le paramètre ne change pas la référence de l’appelant.

:::exam Surcharge vs redéfinition
- **Surcharge** (*overloading*) : même classe (ou héritage), même nom, **paramètres différents**, résolution à la **compilation**.
- **Redéfinition** (*overriding*) : sous-classe, même signature, résolution à l’**exécution** (polymorphisme).
- **Varargs** : \`type... params\` doit être le **dernier** paramètre ; à l’intérieur, c’est un tableau.
:::

:::piege Méthode récursive
Toute récursion doit posséder un **cas de base** pour éviter \`StackOverflowError\`. Exemple : \`factorielle(0) = 1\`.
:::`,
      examples: [
        {
          id: 'ch1-methodes-demo',
          title: 'Surcharge, varargs et passage par valeur',
          code: `import java.util.Arrays;

public class Main {
    static int somme(int a, int b) { return a + b; }
    static double somme(double a, double b) { return a + b; }
    static int somme(int... valeurs) {
        int s = 0;
        for (int v : valeurs) s += v;
        return s;
    }

    static void modifierPrimitif(int x) { x = 99; }
    static void modifierTableau(int[] t) { t[0] = 99; }
    static void remplacerTableau(int[] t) { t = new int[]{7, 7, 7}; }

    static long factorielle(int n) {
        if (n <= 1) return 1;          // cas de base
        return n * factorielle(n - 1); // appel récursif
    }

    public static void main(String[] args) {
        System.out.println("somme(3, 4) = " + somme(3, 4));
        System.out.println("somme(1.5, 2.5) = " + somme(1.5, 2.5));
        System.out.println("somme(1, 2, 3, 4) = " + somme(1, 2, 3, 4));

        int x = 5;
        modifierPrimitif(x);
        System.out.println("primitive après appel : " + x);

        int[] tab = {1, 2, 3};
        modifierTableau(tab);
        System.out.println("tableau après modification : " + Arrays.toString(tab));
        remplacerTableau(tab);
        System.out.println("tableau après remplacement : " + Arrays.toString(tab));
        System.out.println("5! = " + factorielle(5));
    }
}
`,
          expected: `somme(3, 4) = 7
somme(1.5, 2.5) = 4.0
somme(1, 2, 3, 4) = 10
primitive après appel : 5
tableau après modification : [99, 2, 3]
tableau après remplacement : [99, 2, 3]
5! = 120
`,
          note: '`remplacerTableau` réaffecte **localement** la référence `t` : le tableau de l’appelant reste inchangé. En revanche, `modifierTableau` modifie l’objet partagé via la référence.'
        }
      ]
    },
    {
      id: 'ch1-maven',
      title: 'Maven : structure de projet (pom.xml) et cycle de vie',
      content: `## Pourquoi Maven ?

**Maven** est un outil d’automatisation de build et de gestion des dépendances. Il impose une **structure standard** et décrit le projet dans un fichier XML unique : **\`pom.xml\`** (*Project Object Model*).

\`\`\`diagram
mon-projet/
├── pom.xml                      ← configuration, dépendances, plugins
├── src/
│   ├── main/
│   │   ├── java/                ← code source (ex. ma/uae/gestion/App.java)
│   │   └── resources/           ← fichiers de config, properties…
│   └── test/
│       ├── java/                ← tests JUnit (ex. AppTest.java)
│       └── resources/
└── target/                      ← généré par Maven (classes, JAR) — ne pas versionner
\`\`\`

## Le pom.xml minimal

\`\`\`xml
<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>ma.uae.gestion</groupId>
  <artifactId>gestion-etudiants</artifactId>
  <version>1.0.0</version>
  <packaging>jar</packaging>

  <properties>
    <maven.compiler.release>17</maven.compiler.release>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  </properties>

  <dependencies>
    <dependency>
      <groupId>org.junit.jupiter</groupId>
      <artifactId>junit-jupiter</artifactId>
      <version>5.10.2</version>
      <scope>test</scope>
    </dependency>
  </dependencies>
</project>
\`\`\`

**Coordonnées Maven** : \`groupId\` (organisation), \`artifactId\` (projet), \`version\`. Les dépendances sont téléchargées depuis Maven Central vers le dépôt local \`~/.m2/repository\`.

## Cycle de vie par défaut (build lifecycle)

| Phase | Rôle |
|---|---|
| \`validate\` | Valide la structure du projet et le \`pom.xml\` |
| \`compile\` | Compile \`src/main/java\` → \`target/classes\` |
| \`test\` | Exécute les tests unitaires (plugin Surefire) après \`compile\` |
| \`package\` | Crée l’archive (\`target/artifactId-version.jar\`) |
| \`verify\` | Exécute les vérifications d’intégration |
| \`install\` | Copie l’archive dans le dépôt **local** \`~/.m2\` |
| \`deploy\` | Publie l’archive sur un dépôt **distant** |

Les phases sont **séquentielles** : exécuter \`mvn package\` déclenche automatiquement \`validate → compile → test → package\`. Le cycle \`clean\` supprime le dossier \`target/\`. Le cycle \`site\` génère la documentation.

**Commandes utiles** : \`mvn clean compile\`, \`mvn test\`, \`mvn clean package\`, \`mvn clean install\`, \`mvn test -Dtest=AppTest\`, \`mvn package -DskipTests\`.

:::exam À retenir
- \`mvn clean\` **efface** \`target/\` ; \`mvn package\` produit le JAR ; \`mvn install\` va plus loin en l’installant dans \`~/.m2\`.
- Les tests s’exécutent **avant** la création du JAR : si un test échoue, \`package\` échoue.
- Portées (*scopes*) principales : \`compile\` (défaut, disponible partout), \`test\` (tests uniquement), \`provided\` (fourni par le conteneur, ex. servlet API), \`runtime\` (nécessaire à l’exécution, pas à la compilation).
- Le code source se place dans \`src/main/java\` et les tests dans \`src/test/java\`.
:::

:::piege Erreurs fréquentes
- Modifier le dossier \`target/\` à la main : interdit, il est régénéré.
- Oublier l’arborescence standard (\`src/main/java\`) : Maven ne trouve alors aucune classe à compiler.
- Déclarer une dépendance JUnit sans \`<scope>test</scope>\` : elle se retrouve embarquée dans le JAR final.
:::`,
      examples: [
        {
          id: 'ch1-maven-demo',
          title: 'Simulateur du cycle de vie Maven',
          code: `import java.util.Arrays;
import java.util.List;

public class Main {
    enum Phase {
        VALIDATE("valide la structure et le pom.xml"),
        COMPILE("compile src/main/java vers target/classes"),
        TEST("exécute les tests JUnit avec Surefire"),
        PACKAGE("crée le JAR dans target/"),
        VERIFY("vérifie les tests d'intégration"),
        INSTALL("copie le JAR dans le dépôt local ~/.m2"),
        DEPLOY("publie le JAR sur le dépôt distant");

        final String description;
        Phase(String description) { this.description = description; }
    }

    static void simuler(String commande) {
        System.out.println("$ " + commande);
        if (commande.contains("clean")) {
            System.out.println("  → clean : suppression du dossier target/");
        }
        String objectif = commande.replace("mvn", "").replace("clean", "").trim().toUpperCase();
        List<Phase> ordre = Arrays.asList(Phase.values());
        int cible = -1;
        for (int i = 0; i < ordre.size(); i++) {
            if (ordre.get(i).name().equals(objectif)) cible = i;
        }
        if (cible == -1) {
            System.out.println("  ✗ phase inconnue : " + objectif);
            return;
        }
        for (int i = 0; i <= cible; i++) {
            Phase p = ordre.get(i);
            System.out.println("  → " + p.name().toLowerCase() + " : " + p.description);
        }
        System.out.println();
    }

    public static void main(String[] args) {
        simuler("mvn clean package");
        simuler("mvn test");
    }
}
`,
          expected: `$ mvn clean package
  → clean : suppression du dossier target/
  → validate : valide la structure et le pom.xml
  → compile : compile src/main/java vers target/classes
  → test : exécute les tests JUnit avec Surefire
  → package : crée le JAR dans target/

$ mvn test
  → validate : valide la structure et le pom.xml
  → compile : compile src/main/java vers target/classes
  → test : exécute les tests JUnit avec Surefire
`,
          note: '`mvn test` s’arrête à la phase `test` (pas de JAR) tandis que `mvn clean package` exécute toutes les phases jusqu’à `package`, après avoir supprimé `target/`.'
        }
      ]
    }
  ]
});
