window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch2',
  number: 2,
  title: 'Programmation Orientée Objet (POO) en Java',
  duration: '4 h 00',
  description: 'Classes, objets, constructeurs, encapsulation, héritage, polymorphisme, classes abstraites et interfaces : les quatre piliers de la POO et leur mise en œuvre en Java.',
  topics: [
    {
      id: 'ch2-concepts',
      title: 'Les concepts de la POO : encapsulation, héritage, polymorphisme, abstraction',
      content: `## Qu’est-ce que la POO ?

La **programmation orientée objet** modélise un problème sous forme d’**objets** qui possèdent un **état** (attributs) et un **comportement** (méthodes). Une **classe** est le moule ; un **objet** est une instance concrète de ce moule.

## Les 4 piliers

| Pilier | Idée clé | Mécanisme Java |
|---|---|---|
| **Encapsulation** | Cacher les données internes et n’exposer que ce qui est nécessaire | Champs \`private\` + \`getters\`/\`setters\`, classe \`public\` |
| **Héritage** | Réutiliser le code d’une classe existante (\`IS-A\`) | \`extends\`, \`super\` |
| **Polymorphisme** | Un même appel peut avoir plusieurs comportements selon l’objet réel | Redéfinition (\`@Override\`), liaison dynamique |
| **Abstraction** | Se concentrer sur l’essentiel et masquer les détails | \`abstract class\`, \`interface\` |

:::diagram
              ┌──────────────────────┐
              │   Abstraction        │  « Quoi faire ? »
              │  abstract / interface│
              └─────────┬────────────┘
      ┌─────────────────┼─────────────────┐
      ▼                 ▼                 ▼
 Héritage         Polymorphisme      Encapsulation
 « réutiliser »   « même appel,      « protéger l'état »
  extends          plusieurs formes »  private + getters
:::

:::exam Pour l’examen
- **Encapsulation** = données \`private\` + accès contrôlé par des méthodes \`public\`.
- **Héritage** = relation « **est un** » (*is-a*) ; ne pas confondre avec « a un » (*has-a*) qui se traduit par la **composition**.
- **Polymorphisme** = redéfinition de méthode + référence de la superclasse pointant vers un objet de la sous-classe.
- **Abstraction** = ne pas pouvoir instancier une classe abstraite ou une interface ; on passe par des sous-classes concrètes.
:::

:::piege Confusion fréquente
Surcharge (*overloading*) = polymorphisme **statique** (choix à la compilation). Redéfinition (*overriding*) = polymorphisme **dynamique** (choix à l’exécution selon le type réel de l’objet).
:::`,
      examples: [
        {
          id: 'ch2-piliers',
          title: 'Les 4 piliers en un seul programme',
          code: `import java.util.ArrayList;
import java.util.List;

abstract class Animal {                 // ABSTRACTION
    private final String nom;           // ENCAPSULATION
    protected Animal(String nom) { this.nom = nom; }
    public String getNom() { return nom; }
    public abstract String crier();     // méthode abstraite
}

class Chien extends Animal {            // HÉRITAGE
    public Chien(String nom) { super(nom); }
    @Override public String crier() { return getNom() + " dit : Wouf !"; }
}

class Chat extends Animal {
    public Chat(String nom) { super(nom); }
    @Override public String crier() { return getNom() + " dit : Miaou !"; }
}

public class Main {
    public static void main(String[] args) {
        List<Animal> animaux = new ArrayList<>();
        animaux.add(new Chien("Rex"));
        animaux.add(new Chat("Mina"));
        animaux.add(new Chien("Max"));

        for (Animal a : animaux) {      // POLYMORPHISME
            System.out.println(a.crier()); // appelle la méthode du type réel
        }
    }
}
`,
          expected: `Rex dit : Wouf !
Mina dit : Miaou !
Max dit : Wouf !
`,
          note: 'La boucle manipule des `Animal` mais exécute le `crier()` **réel** de `Chien` ou `Chat` : c’est la liaison dynamique.'
        }
      ]
    },
    {
      id: 'ch2-classes-objets',
      title: 'Classes, objets, attributs et méthodes',
      content: `## Définir une classe

\`\`\`java
public class CompteBancaire {
    // Attributs (état de chaque objet)
    private String titulaire;
    private double solde;

    // Constructeur
    public CompteBancaire(String titulaire, double soldeInitial) {
        this.titulaire = titulaire;
        this.solde = soldeInitial;
    }

    // Méthodes (comportement)
    public void deposer(double montant) {
        if (montant > 0) solde += montant;
    }

    public double getSolde() { return solde; }
}
\`\`\`

## Créer et utiliser des objets

- \`new\` alloue l’objet sur le **tas** et renvoie sa **référence** ; le constructeur initialise l’état.
- L’opérateur **\`.\`** accède aux membres : \`compte.deposer(100);\`.
- Deux objets créés avec \`new\` ont des **états indépendants**, même s’ils proviennent de la même classe.
- \`this\` désigne l’objet courant ; il est indispensable quand un paramètre porte le même nom qu’un attribut (\`this.solde = solde;\`).

## Attributs et variables locales

| Élément | Emplacement | Valeur par défaut |
|---|---|---|
| Attribut d’instance | Dans le tas, avec l’objet | \`0\`, \`false\`, \`null\`… |
| Attribut \`static\` | Une seule fois pour la classe | idem |
| Variable locale / paramètre | Dans la pile | **aucune** : initialisation obligatoire |

:::exam À ne pas oublier
- Une classe \`public\` doit être déclarée dans un fichier portant **exactement son nom** (\`CompteBancaire.java\`). Plusieurs classes non \`public\` peuvent cohabiter dans un même fichier.
- En Java, **tout** (sauf les 8 primitives) est un objet ou une référence ; les tableaux sont des objets.
- Une méthode d’instance peut accéder aux attributs d’instance ; une méthode \`static\` **non** (elle n’a pas de \`this\`).
:::

:::piege Référence null
Déclarer \`CompteBancaire c;\` ne crée **aucun objet** : la référence vaut \`null\`. Appeler \`c.deposer(10)\` lève alors une \`NullPointerException\`. Il faut toujours faire \`c = new CompteBancaire(...);\`.
:::`,
      examples: [
        {
          id: 'ch2-compte',
          title: 'Deux objets CompteBancaire indépendants',
          code: `public class Main {
    static class CompteBancaire {
        private final String titulaire;
        private double solde;

        CompteBancaire(String titulaire, double soldeInitial) {
            this.titulaire = titulaire;
            this.solde = soldeInitial;
        }

        void deposer(double montant) {
            if (montant > 0) {
                solde += montant;
                System.out.println("+" + montant + " sur le compte de " + titulaire);
            } else {
                System.out.println("Montant invalide ignoré.");
            }
        }

        boolean retirer(double montant) {
            if (montant > 0 && solde >= montant) {
                solde -= montant;
                return true;
            }
            return false;
        }

        double getSolde() { return solde; }
        String getTitulaire() { return titulaire; }
    }

    public static void main(String[] args) {
        CompteBancaire c1 = new CompteBancaire("Amina", 500);
        CompteBancaire c2 = new CompteBancaire("Yassine", 200);

        c1.deposer(150);
        c1.deposer(-20);
        System.out.println("Retrait de 800 par c1 : " + c1.retirer(800));
        System.out.println("Retrait de 300 par c2 : " + c2.retirer(300));

        System.out.println("Solde de " + c1.getTitulaire() + " : " + c1.getSolde());
        System.out.println("Solde de " + c2.getTitulaire() + " : " + c2.getSolde());
    }
}
`,
          expected: `+150.0 sur le compte de Amina
Montant invalide ignoré.
Retrait de 800 par c1 : false
Retrait de 300 par c2 : false
Solde de Amina : 650.0
Solde de Yassine : 200.0
`
        }
      ]
    },
    {
      id: 'ch2-constructeurs',
      title: 'Constructeurs : défaut, paramétré, surcharge et this(...)',
      content: `## Rôle et règles

Un **constructeur** initialise un objet lors du \`new\`. Il porte **le nom exact de la classe** et n’a **aucun type de retour** (pas même \`void\`).

| Type de constructeur | Description |
|---|---|
| **Par défaut** (implicite) | Fourni par le compilateur **uniquement si aucun constructeur n’est déclaré** ; il ne fait rien (ou appelle \`super()\`) |
| **Paramétré** | Reçoit des arguments pour initialiser les attributs |
| **Surchargé** | Plusieurs constructeurs de même nom avec des paramètres différents |
| **Copie** (optionnel) | Crée un nouvel objet à partir d’un objet existant |

**Règle d’or :** dès que vous écrivez un constructeur, le constructeur par défaut implicite **disparaît**. Si vous voulez \`new Etudiant()\`, il faut le déclarer explicitement.

## Chaînage avec this(...)

\`this(args...)\` appelle **un autre constructeur de la même classe**. Il doit être la **première instruction** du constructeur. On ne peut pas utiliser \`this(...)\` et \`super(...)\` dans le même constructeur. Le chaînage évite la duplication du code d’initialisation.

\`\`\`java
public Etudiant() {
    this("Inconnu", 0);          // appelle Etudiant(String, int)
}
public Etudiant(String nom) {
    this(nom, 0);                // appelle Etudiant(String, int)
}
public Etudiant(String nom, int age) {
    this.nom = nom;
    this.age = age;
}
\`\`\`

:::exam À retenir
- Un constructeur n’a **pas de type de retour** ; écrire \`public void Etudiant()\` crée une **méthode** ordinaire, pas un constructeur !
- \`this(...)\` doit être la **première ligne** ; \`super(...)\` aussi (voir héritage).
- Les constructeurs ne sont **pas hérités** : une sous-classe appelle celui de sa superclasse via \`super(...)\`.
- On peut déclarer un constructeur \`private\` (utile pour les classes utilitaires ou le pattern Singleton).
:::

:::piege Initialisation par défaut
Un constructeur qui ne fait rien laisse les attributs à leur valeur par défaut (\`null\`, \`0\`, \`false\`). Pour une classe \`Etudiant\`, un attribut \`String nom\` non initialisé vaut \`null\`, ce qui peut provoquer une \`NullPointerException\` plus tard (\`nom.length()\`).
:::`,
      examples: [
        {
          id: 'ch2-constructeurs-demo',
          title: 'Chaînage de constructeurs avec this(...)',
          code: `public class Main {
    static class Etudiant {
        private final String nom;
        private final int age;
        private final String filiere;

        // 1) Constructeur par défaut explicite
        Etudiant() {
            this("Inconnu", 18);
        }

        // 2) Constructeur avec un paramètre
        Etudiant(String nom) {
            this(nom, 18);
        }

        // 3) Constructeur principal (celui qui initialise réellement)
        Etudiant(String nom, int age) {
            this(nom, age, "Non définie");
        }

        Etudiant(String nom, int age, String filiere) {
            this.nom = (nom == null || nom.isBlank()) ? "Inconnu" : nom;
            this.age = age;
            this.filiere = filiere;
        }

        @Override public String toString() {
            return nom + " (" + age + " ans) — " + filiere;
        }
    }

    public static void main(String[] args) {
        Etudiant e1 = new Etudiant();
        Etudiant e2 = new Etudiant("Salma");
        Etudiant e3 = new Etudiant("Omar", 20);
        Etudiant e4 = new Etudiant("  ", 22, "Génie Informatique");
        System.out.println(e1);
        System.out.println(e2);
        System.out.println(e3);
        System.out.println(e4);
    }
}
`,
          expected: `Inconnu (18 ans) — Non définie
Salma (18 ans) — Non définie
Omar (20 ans) — Non définie
Inconnu (22 ans) — Génie Informatique
`,
          note: 'Tous les constructeurs finissent par déléguer au constructeur principal à 3 paramètres : une seule logique d’initialisation, zéro duplication.'
        }
      ]
    },
    {
      id: 'ch2-acces',
      title: 'Modificateurs d’accès : private, package-private, protected, public',
      content: `## Les quatre niveaux de visibilité

| Modificateur | Même classe | Même package | Sous-classe (autre package) | Partout |
|---|:---:|:---:|:---:|:---:|
| \`private\` | ✅ | ❌ | ❌ | ❌ |
| *(aucun)* — package-private | ✅ | ✅ | ❌ | ❌ |
| \`protected\` | ✅ | ✅ | ✅ *(via héritage)* | ❌ |
| \`public\` | ✅ | ✅ | ✅ | ✅ |

- **Encapsulation** : attributs \`private\`, accès via des méthodes \`public\` (\`getX()\`, \`setX()\`) avec validation si nécessaire.
- Une classe \`public\` doit être dans un fichier du même nom ; une classe sans modificateur est **package-private** (visible seulement dans son package).
- \`protected\` ouvre l’accès aux **sous-classes** et au **même package**.
- Les interfaces imposent à leurs méthodes d’être \`public\` ; les champs d’interface sont \`public static final\`.

:::exam Règles d’examen
- \`private\` est le niveau **le plus restrictif**, \`public\` le plus large.
- Un constructeur \`private\` empêche l’instanciation directe depuis l’extérieur de la classe.
- Les getters/setters permettent de **valider** les données (ex. refuser un âge négatif) ou de rendre un attribut **lecture seule** (getter sans setter).
- Les membres \`private\` ne sont **pas accessibles** dans une sous-classe, même avec \`extends\` ; on passe par les getters/setters ou \`protected\`.
:::

:::piege protected et package
Un membre \`protected\` est accessible dans une sous-classe **située dans un autre package uniquement à travers une référence du type de la sous-classe** (pas via une instance quelconque de la superclasse). En pratique : \`this.champProtege\` est autorisé dans la sous-classe.
:::`,
      examples: [
        {
          id: 'ch2-acces-demo',
          title: 'private, package-private et protected en action',
          code: `class Vehicule {                       // package-private (même fichier = même package)
    private String secret = "code moteur"; // privé : inaccessible hors de Vehicule
    protected int vitesse = 0;             // protégé : accessible aux sous-classes
    String modele;                         // package-private : accessible dans le package

    Vehicule(String modele) { this.modele = modele; }

    public String getSecret() { return secret; }   // seul accès autorisé
    public void accelerer(int delta) { vitesse += delta; }
}

class Voiture extends Vehicule {
    Voiture(String modele) { super(modele); }

    void turbo() {
        vitesse += 20;                     // protected : OK via héritage
        System.out.println("Turbo ! vitesse = " + vitesse);
        // secret = "piraté";             // ERREUR : private
    }
}

public class Main {
    public static void main(String[] args) {
        Voiture v = new Voiture("Dacia");
        System.out.println("Modèle : " + v.modele);       // package-private : OK
        System.out.println("Secret via getter : " + v.getSecret());
        v.accelerer(50);
        v.turbo();
        // v.secret;                                       // ERREUR : private
    }
}
`,
          expected: `Modèle : Dacia
Secret via getter : code moteur
Turbo ! vitesse = 70
`,
          note: 'Le champ `secret` reste inatteignable directement : seul le getter public l’expose. `protected` permet à `Voiture` de manipuler `vitesse` sans passer par un setter.'
        }
      ]
    },
    {
      id: 'ch2-static',
      title: 'Membres static vs membres d’instance',
      content: `## Deux catégories de membres

| | Membres **d’instance** | Membres **statiques** (\`static\`) |
|---|---|---|
| Appartiennent à | Chaque **objet** | La **classe** elle-même |
| Nombre en mémoire | Un par objet | **Un seul** pour toute la classe |
| Accès | \`objet.membre\` | \`Classe.membre\` (recommandé) |
| Accès à \`this\` | Oui | **Non** |
| Accès aux attributs d’instance | Oui | **Non directement** (il faut un objet) |
| Surcharge possible | Oui | Oui |
| Redéfinition (override) | Oui | **Non** (masquage / *hiding*) |

## Uses typiques de static

- **Constantes** : \`public static final double PI = 3.14159;\`
- **Méthodes utilitaires** : \`Math.max(a, b)\`, \`Integer.parseInt("42")\`, \`Arrays.sort(t)\`.
- **Compteurs partagés**, **méthodes fabriques** (\`LocalDate.now()\`, \`List.of(...)\`).
- **Bloc d’initialisation statique** : \`static { ... }\` exécuté une seule fois au chargement de la classe.

\`\`\`java
public class Compteur {
    private static int nbInstances = 0; // partagé
    private final int id;               // propre à chaque objet

    public Compteur() {
        nbInstances++;
        this.id = nbInstances;
    }

    public static int getNbInstances() { return nbInstances; } // pas de this !
    public int getId() { return id; }
}
\`\`\`

:::exam Pièges classiques
- Depuis une méthode \`static\`, impossible d’appeler directement une méthode ou un attribut **d’instance** : \`this\` n’existe pas dans un contexte statique.
- On peut appeler une méthode statique via une référence d’objet (\`c.getNbInstances()\`), mais c’est **déconseillé** : utilisez toujours \`Compteur.getNbInstances()\`.
- Une méthode \`static\` ne peut **jamais** être redéfinie (\`@Override\` interdit) ; elle peut seulement être **masquée** dans une sous-classe.
- \`main\` est \`static\` : c’est pourquoi vous ne pouvez pas appeler directement une méthode d’instance depuis \`main\` sans créer d’objet.
:::

:::astuce Classe utilitaire
Une classe ne contenant que des méthodes statiques doit avoir un constructeur \`private\` pour empêcher son instanciation (ex. \`java.lang.Math\`).
:::`,
      examples: [
        {
          id: 'ch2-static-demo',
          title: 'Compteur d’instances et méthode utilitaire statique',
          code: `public class Main {
    static class Compteur {
        private static int nbInstances = 0;
        private final int id;

        Compteur() {
            nbInstances++;
            this.id = nbInstances;
        }

        static int getNbInstances() { return nbInstances; }
        int getId() { return id; }
    }

    static class MathUtils {
        private MathUtils() { } // interdit l'instanciation

        static int pgcd(int a, int b) {
            a = Math.abs(a);
            b = Math.abs(b);
            while (b != 0) {
                int r = a % b;
                a = b;
                b = r;
            }
            return a;
        }

        static boolean estPair(int n) { return n % 2 == 0; }
    }

    public static void main(String[] args) {
        Compteur c1 = new Compteur();
        Compteur c2 = new Compteur();
        Compteur c3 = new Compteur();
        System.out.println("Instances créées : " + Compteur.getNbInstances());
        System.out.println("c1.id = " + c1.getId() + ", c2.id = " + c2.getId() + ", c3.id = " + c3.getId());

        System.out.println("PGCD(48, 18) = " + MathUtils.pgcd(48, 18));
        System.out.println("42 est pair : " + MathUtils.estPair(42));
        System.out.println("PI (java.lang.Math) = " + Math.PI);
    }
}
`,
          expected: `Instances créées : 3
c1.id = 1, c2.id = 2, c3.id = 3
PGCD(48, 18) = 6
42 est pair : true
PI (java.lang.Math) = 3.141592653589793
`
        }
      ]
    },
    {
      id: 'ch2-final',
      title: 'Le mot-clé final : constantes, méthodes et classes',
      content: `## Trois usages de final

| Usage | Effet | Exemple |
|---|---|---|
| \`final\` sur une **variable** | Affectation unique : la valeur ne peut plus changer | \`final int MAX = 100;\` |
| \`final\` sur une **méthode** | Interdit la **redéfinition** dans les sous-classes | \`public final void afficher()\` |
| \`final\` sur une **classe** | Interdit l’**héritage** (\`extends\`) | \`public final class String\` |

- **Constante de classe** : \`public static final\` avec un nom en \`MAJUSCULES_AVEC_UNDERSCORES\` (ex. \`Math.PI\`, \`Integer.MAX_VALUE\`).
- **Variable finale non initialisée** (*blank final*) : elle peut être affectée une seule fois dans chaque constructeur ou dans un initialiseur d’instance.
- **\`final\` sur un paramètre** : la méthode ne peut pas réaffecter le paramètre.
- **\`final\` sur une référence** : la **référence** ne peut plus pointer vers un autre objet, mais **l’objet lui-même reste mutable** (on peut appeler ses setters ou modifier ses attributs non finaux).

\`\`\`java
final List<String> liste = new ArrayList<>();
liste.add("A");       // ✅ autorisé : on modifie l'objet
// liste = new ArrayList<>(); // ❌ interdit : on réaffecte la référence
\`\`\`

:::exam À retenir
- Les classes \`String\`, \`Integer\`, \`Math\`, \`System\` sont **finales** : on ne peut pas les étendre.
- \`final\` ≠ \`static\` : un attribut \`final\` peut être propre à chaque objet (ex. \`private final String nom;\` initialisé dans le constructeur).
- Une méthode \`final\` garantit un comportement non modifiable par héritage (sécurité, invariant de classe).
- \`final\` sur une variable locale avec lambda permet de la capturer (elle doit être *effectivement finale*).
:::

:::piege final et objets
\`final Etudiant e = new Etudiant("Amina");\` interdit \`e = new Etudiant("Omar");\` mais **autorise** \`e.setNom("Omar");\` si la classe possède un setter. Pour rendre un objet réellement immuable, il faut aussi des attributs \`private final\`, pas de setters et des getters défensifs.
:::`,
      examples: [
        {
          id: 'ch2-final-demo',
          title: 'Variable finale, blank final, méthode final et classe final',
          code: `public class Main {
    static final double TVA = 0.20;      // constante de classe
    static int nbOperations = 0;

    static class Facture {
        private final int numero;        // blank final : initialisé dans le constructeur
        private final double montantHT;
        private double montantTTC;

        Facture(int numero, double montantHT) {
            this.numero = numero;
            this.montantHT = montantHT;
            this.montantTTC = montantHT * (1 + TVA);
        }

        final void afficher() {          // non redéfinissable
            System.out.printf(java.util.Locale.ROOT, "Facture n°%d : HT = %.2f, TTC = %.2f%n",
                    numero, montantHT, montantTTC);
        }
    }

    static final class ClientVIP {        // classe finale : pas d'héritage possible
        final String nom;
        ClientVIP(String nom) { this.nom = nom; }
    }

    public static void main(String[] args) {
        Facture f = new Facture(101, 250.0);
        f.afficher();

        final StringBuilder sb = new StringBuilder("Java");
        sb.append(" 17");                 // l'objet est modifiable
        // sb = new StringBuilder("Autre"); // interdit : référence finale
        System.out.println("Buffer : " + sb);

        final int[] tab = {1, 2, 3};
        tab[0] = 99;                      // le contenu est modifiable
        System.out.println("tab[0] = " + tab[0]);

        ClientVIP vip = new ClientVIP("M. Alaoui");
        System.out.println("Client : " + vip.nom + " ; TVA = " + TVA);
    }
}
`,
          expected: `Facture n°101 : HT = 250.00, TTC = 300.00
Buffer : Java 17
tab[0] = 99
Client : M. Alaoui ; TVA = 0.2
`,
          note: '`final` protège la **référence** ou la **déclaration**, pas nécessairement le contenu de l’objet. `StringBuilder` et les tableaux restent modifiables via une variable finale.'
        }
      ]
    },
    {
      id: 'ch2-heritage',
      title: 'Héritage avec extends et redéfinition de méthode (@Override)',
      content: `## Le mécanisme de l’héritage

\`\`\`java
public class Personne {
    protected String nom;
    public Personne(String nom) { this.nom = nom; }
    public String presenter() { return "Je suis " + nom; }
}

public class Etudiant extends Personne {
    private String filiere;
    public Etudiant(String nom, String filiere) {
        super(nom);               // appelle Personne(String) — 1re instruction
        this.filiere = filiere;
    }
    @Override
    public String presenter() {
        return super.presenter() + ", étudiant en " + filiere;
    }
}
\`\`\`

- **\`extends\`** établit une relation « **est un** » (*is-a*) : \`Etudiant IS-A Personne\`.
- Java n’autorise que l’**héritage simple de classes** (une seule superclasse), mais l’**héritage multiple d’interfaces** est possible.
- **Toute classe hérite implicitement de \`java.lang.Object\`** : méthodes \`toString()\`, \`equals()\`, \`hashCode()\`, \`getClass()\`…
- Les **constructeurs ne sont pas hérités** ; la première instruction du constructeur d’une sous-classe est toujours \`super(...)\` (implicite si absent, appel de \`super()\` sans argument).
- Les membres \`private\` de la superclasse **ne sont pas accessibles** directement dans la sous-classe ; \`protected\` et \`public\` le sont.
- **Redéfinition (*overriding*)** : même nom, mêmes paramètres, même type de retour (ou covariant), visibilité non réduite ; **\`@Override\`** demande au compilateur de vérifier la signature.

## super et redéfinition

- \`super.methode()\` appelle la version de la superclasse.
- On ne peut pas redéfinir une méthode \`final\`, \`static\` ou \`private\`.
- L’annotation **\`@Override\`** n’est pas obligatoire mais fortement recommandée : elle détecte les erreurs de signature à la compilation.

:::exam À retenir
- Constructeur de sous-classe → **\`super(...)\` en premier** (avant tout usage de \`this\`).
- \`Object\` est la racine de toute hiérarchie Java.
- **Composition plutôt qu’héritage** quand la relation est « a un » : une \`Voiture\` **a un** \`Moteur\`, elle n’**est pas** un \`Moteur\`.
- \`final class\` ne peut pas être étendue ; \`final method\` ne peut pas être redéfinie.
:::

:::piege Constructeur par défaut de la superclasse
Si la superclasse ne possède **aucun constructeur sans paramètre** et que la sous-classe n’appelle pas explicitement \`super(args...)\`, la compilation échoue : \`constructor Personne() cannot be applied\`.
:::`,
      examples: [
        {
          id: 'ch2-heritage-demo',
          title: 'Personne → Etudiant : super(...) et @Override',
          code: `public class Main {
    static class Personne {
        protected final String nom;
        protected final int age;

        Personne(String nom, int age) {
            this.nom = nom;
            this.age = age;
        }

        String presenter() {
            return "Je suis " + nom + ", " + age + " ans";
        }
    }

    static class Etudiant extends Personne {
        private final String filiere;

        Etudiant(String nom, int age, String filiere) {
            super(nom, age);          // appel du constructeur Personne
            this.filiere = filiere;
        }

        @Override
        String presenter() {
            return super.presenter() + ", étudiant en " + filiere;
        }
    }

    static class EtudiantBoursier extends Etudiant {
        private final double bourse;

        EtudiantBoursier(String nom, int age, String filiere, double bourse) {
            super(nom, age, filiere);
            this.bourse = bourse;
        }

        @Override
        String presenter() {
            return super.presenter() + " (boursier : " + bourse + " DH/mois)";
        }
    }

    public static void main(String[] args) {
        Personne p = new Personne("Mme Alaoui", 40);
        Etudiant e = new Etudiant("Omar", 20, "Informatique");
        EtudiantBoursier b = new EtudiantBoursier("Salma", 21, "Réseaux", 1200);

        System.out.println(p.presenter());
        System.out.println(e.presenter());
        System.out.println(b.presenter());
        System.out.println("b instanceof Personne : " + (b instanceof Personne));
        System.out.println("b instanceof Etudiant : " + (b instanceof Etudiant));
    }
}
`,
          expected: `Je suis Mme Alaoui, 40 ans
Je suis Omar, 20 ans, étudiant en Informatique
Je suis Salma, 21 ans, étudiant en Réseaux (boursier : 1200.0 DH/mois)
b instanceof Personne : true
b instanceof Etudiant : true
`,
          note: 'Chaque niveau appelle `super.presenter()` et ajoute sa spécificité : c’est une chaîne de redéfinitions. `@Override` garantit que la signature correspond bien à celle de la superclasse.'
        }
      ]
    },
    {
      id: 'ch2-polymorphisme',
      title: 'Polymorphisme et liaison dynamique',
      content: `## Deux formes de polymorphisme

1. **Polymorphisme statique (compilation)** : la **surcharge** (*overloading*) — plusieurs méthodes de même nom, choisies selon les arguments.
2. **Polymorphisme dynamique (exécution)** : la **redéfinition** (*overriding*) — la méthode exécutée dépend du **type réel** de l’objet, pas du type de la référence.

\`\`\`java
Animal a = new Chien("Rex");  // upcast implicite : Chien IS-A Animal
a.crier();                    // exécute Chien.crier() (liaison dynamique)
\`\`\`

## Règles de la liaison dynamique

- Le **type déclaré** (référence) détermine les méthodes **accessibles** à la compilation.
- Le **type réel** (objet construit avec \`new\`) détermine la méthode **exécutée** à l’exécution.
- **Upcast** (sous-classe → superclasse) : implicite et sûr.
- **Downcast** (superclasse → sous-classe) : explicite, à vérifier avec **\`instanceof\`** (avec *pattern matching* depuis Java 16 : \`if (a instanceof Chien c) { c.rapporter(); }\`).

\`\`\`java
Animal a = new Chien("Rex");
if (a instanceof Chien chien) {
    chien.rapporter();   // accès aux méthodes spécifiques de Chien
} else {
    System.out.println("Pas un chien");
}
\`\`\`

:::exam À mémoriser
- La redéfinition est résolue à l’**exécution** (JVM) ; la surcharge à la **compilation**.
- \`static\`, \`private\` et \`final\` ne participent **pas** au polymorphisme dynamique.
- Les **attributs** ne sont pas polymorphes : l’accès à un champ dépend du type de la référence, pas du type réel (ne pas masquer les champs !).
- Un **tableau ou une collection de type superclasse** peut contenir des objets de n’importe quelle sous-classe : c’est la base du polymorphisme.
:::

:::piege ClassCastException
Un downcast sans vérification peut lever \`ClassCastException\` à l’exécution : \`Chien c = (Chien) animal;\` échoue si \`animal\` est en réalité un \`Chat\`. Utilisez toujours \`instanceof\` avant un cast.
:::`,
      examples: [
        {
          id: 'ch2-polymorphisme-demo',
          title: 'Liaison dynamique et instanceof avec pattern matching',
          code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    static abstract class Employe {
        protected final String nom;
        Employe(String nom) { this.nom = nom; }
        abstract double salaire();
        String resume() { return nom + " — salaire : " + salaire() + " DH"; }
    }

    static class Developpeur extends Employe {
        private final int heuresSup;
        Developpeur(String nom, int heuresSup) { super(nom); this.heuresSup = heuresSup; }
        @Override double salaire() { return 8000 + heuresSup * 250; }
    }

    static class Manager extends Employe {
        private final double prime;
        Manager(String nom, double prime) { super(nom); this.prime = prime; }
        @Override double salaire() { return 12000 + prime; }
    }

    static class Stagiaire extends Employe {
        Stagiaire(String nom) { super(nom); }
        @Override double salaire() { return 1500; }
    }

    public static void main(String[] args) {
        List<Employe> equipe = new ArrayList<>();
        equipe.add(new Developpeur("Omar", 12));
        equipe.add(new Manager("Mme Alaoui", 3500));
        equipe.add(new Stagiaire("Salma"));

        double masse = 0;
        for (Employe e : equipe) {
            System.out.println(e.resume());  // appelle le salaire() réel
            masse += e.salaire();
            if (e instanceof Developpeur dev) {
                System.out.println("  → " + dev.nom + " a fait " + dev.heuresSup + " heures supplémentaires");
            }
        }
        System.out.println("Masse salariale : " + masse + " DH");
    }
}
`,
          expected: `Omar — salaire : 11000.0 DH
  → Omar a fait 12 heures supplémentaires
Mme Alaoui — salaire : 15500.0 DH
Salma — salaire : 1500.0 DH
Masse salariale : 28000.0 DH
`,
          note: 'La boucle ne connaît que le type `Employe`, mais chaque appel à `salaire()` invoque la version de la classe réelle. Le pattern `instanceof Developpeur dev` évite un cast explicite.'
        }
      ]
    },
    {
      id: 'ch2-abstrait-interfaces',
      title: 'Classes abstraites vs interfaces (méthodes default et static, Java 8+)',
      content: `## Classe abstraite (\`abstract class\`)

- Ne peut **pas être instanciée** (\`new Forme()\` interdit).
- Peut contenir des **méthodes abstraites** (sans corps) et des **méthodes concrètes**, des **attributs**, des **constructeurs**.
- Une sous-classe concrète **doit** implémenter toutes les méthodes abstraites, sinon elle est elle-même abstraite.
- **Héritage simple** : une classe n’étend qu’une seule classe abstraite.

## Interface (\`interface\`)

- Définit un **contrat** : « ce que la classe sait faire », sans imposer son héritage.
- Une classe **implémente** une ou plusieurs interfaces : \`class Avion extends Vehicule implements Volant, Transportable\`.
- Membres implicites : méthodes \`public abstract\`, constantes \`public static final\`.
- **Java 8+** : méthodes **\`default\`** (avec corps, non abstraites, redéfinissables) et méthodes **\`static\`** (appelées via l’interface : \`Volant.utiliser()\`). **Java 9+** : méthodes \`private\` dans les interfaces (helpers internes).
- Une interface **n’a pas de constructeur** ni d’attribut d’instance.
- **\`@FunctionalInterface\`** : interface à **une seule méthode abstraite** (utilisable avec une lambda).

| Critère | Classe abstraite | Interface |
|---|---|---|
| Instanciation | Non | Non |
| Héritage multiple | Non (une seule) | **Oui** (plusieurs interfaces) |
| Attributs d’instance | Oui | Non (constantes seulement) |
| Constructeurs | Oui | Non |
| Méthodes concrètes | Oui | Oui (\`default\`, \`static\`, depuis Java 8) |
| Quand l’utiliser | Relation **IS-A** forte, code partagé | **Capacité** transverse, contrat |

:::exam Règle de choix
- **Classe abstraite** : classes de la même famille qui partagent un **état** et du **code** (ex. \`Forme\`, \`Employe\`).
- **Interface** : capacité que des classes **sans lien de parenté** peuvent acquérir (ex. \`Comparable\`, \`Runnable\`, \`Serializable\`).
- Une classe abstraite peut **implémenter** une interface sans redéfinir ses méthodes : les sous-classes concrètes devront le faire.
- Une méthode \`default\` d’interface est **héritée** ; si deux interfaces fournissent la même méthode par défaut, la classe doit la redéfinir (conflit de diamant).
:::

:::piege Méthodes static d’interface
Une méthode \`static\` déclarée dans une interface **n’est pas héritée** par les classes qui l’implémentent : on l’appelle uniquement via le nom de l’interface (\`Prime.calculerTaux(...)\`). Elle ne peut pas être redéfinie.
:::`,
      examples: [
        {
          id: 'ch2-abstrait-interfaces-demo',
          title: 'Classe abstraite Employe + interface Prime avec méthode default',
          code: `public class Main {
    interface Prime {
        double tauxPrime();

        // Méthode default (Java 8+) : comportement réutilisable
        default double calculerPrime(double salaireBase) {
            return salaireBase * tauxPrime();
        }

        // Méthode static (Java 8+) : appelée via Prime.arrondir(...)
        static double arrondir(double valeur) {
            return Math.round(valeur * 100.0) / 100.0;
        }
    }

    abstract static class Employe {
        protected final String nom;
        protected final double salaireBase;
        protected Employe(String nom, double salaireBase) {
            this.nom = nom;
            this.salaireBase = salaireBase;
        }
        abstract double salaireTotal();
        String fiche() { return nom + " : " + salaireTotal() + " DH"; }
    }

    static class Ingenieur extends Employe implements Prime {
        Ingenieur(String nom, double salaireBase) { super(nom, salaireBase); }
        @Override public double tauxPrime() { return 0.20; }
        @Override double salaireTotal() {
            return Prime.arrondir(salaireBase + calculerPrime(salaireBase));
        }
    }

    static class Commercial extends Employe implements Prime {
        private final double chiffreAffaires;
        Commercial(String nom, double salaireBase, double chiffreAffaires) {
            super(nom, salaireBase);
            this.chiffreAffaires = chiffreAffaires;
        }
        @Override public double tauxPrime() { return 0.05; }
        @Override double salaireTotal() {
            return Prime.arrondir(salaireBase + calculerPrime(chiffreAffaires));
        }
    }

    public static void main(String[] args) {
        Employe e1 = new Ingenieur("Omar", 10000);
        Employe e2 = new Commercial("Salma", 6000, 40000);
        System.out.println(e1.fiche());
        System.out.println(e2.fiche());
        System.out.println("Ingénieur est-il une Prime ? " + (e1 instanceof Prime));
        System.out.println("Taux arrondi (100.556) : " + Prime.arrondir(100.556));
    }
}
`,
          expected: `Omar : 12000.0 DH
Salma : 8000.0 DH
Ingénieur est-il une Prime ? true
Taux arrondi (100.556) : 100.56
`,
          note: 'La classe abstraite factorise l’état (`nom`, `salaireBase`) et le comportement commun ; l’interface `Prime` apporte la **capacité** de calcul de prime, avec une méthode `default` mutualisée et une méthode `static` utilitaire.'
        }
      ]
    },
    {
      id: 'ch2-packages',
      title: 'Packages et imports',
      content: `## Organiser les classes avec package

Un **package** regroupe des classes liées et évite les collisions de noms (deux classes \`Utilisateur\` dans deux packages différents peuvent coexister). Le nom du package correspond à l’**arborescence des dossiers** :

\`\`\`java
package ma.uae.gestion;

import java.util.List;
import java.util.ArrayList;
import java.time.LocalDate;
import static java.lang.Math.max;  // import statique

public class Etudiant {
    // ...
}
\`\`\`

\`\`\`diagram
src/main/java/
└── ma/uae/gestion/
    ├── App.java            → package ma.uae.gestion;
    ├── model/Etudiant.java → package ma.uae.gestion.model;
    └── service/EtudiantService.java → import ma.uae.gestion.model.Etudiant;
\`\`\`

## Règles d’import

- \`import\` se place **après** \`package\` et **avant** la déclaration de la classe.
- Le paquet **\`java.lang\`** est importé **automatiquement** (\`String\`, \`System\`, \`Math\`, \`Object\`, \`Integer\`…).
- Les classes du **même package** sont accessibles **sans import**.
- \`import java.util.*;\` importe toutes les classes du package (pas les sous-packages).
- **Import statique** : \`import static java.lang.Math.*;\` permet d’écrire \`sqrt(16)\` au lieu de \`Math.sqrt(16)\`.
- **Nom qualifié** : \`java.util.ArrayList<String> liste = new java.util.ArrayList<>();\` (utile en cas de conflit de noms).
- Si deux classes importées ont le même nom simple, il faut utiliser un nom qualifié pour au moins l’une des deux.
- Conventions : \`package\` en minuscules, **domaine inversé** (\`ma.uae.gestion\`), classes en \`CamelCase\`.

:::exam À retenir
- \`java.lang\` n’a **jamais** besoin d’être importé.
- Le fichier source d’une classe \`public\` doit être dans le dossier correspondant au package et porter le nom de la classe.
- Un import de package (\`import java.util.*;\`) ne rend pas visibles les classes des sous-packages (\`java.util.concurrent\`).
- Deux classes de même nom simple dans deux imports différents : le compilateur signale une **ambiguïté**.
:::

:::piege Erreur classique
Écrire \`package ma.uae;\` sans placer le fichier dans le dossier \`ma/uae/\` provoque une erreur de compilation/javac ou de build Maven. En Maven, le fichier doit être dans \`src/main/java/ma/uae/\`.
:::`,
      examples: [
        {
          id: 'ch2-packages-demo',
          title: 'java.lang implicite, import qualifié et import statique',
          code: `// Pas d'import pour java.lang : String, System, Math sont accessibles directement
import static java.lang.Math.max;
import static java.lang.Math.sqrt;

import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        String message = "java.lang est importé automatiquement";
        System.out.println(message);

        // java.util.List / ArrayList importés explicitement
        List<String> modules = new ArrayList<>();
        modules.add("Java SE");
        modules.add("Maven");
        modules.add("JDBC");
        System.out.println("Modules : " + modules);

        // Import statique : max et sqrt appelés sans le préfixe Math
        System.out.println("max(12, 27) = " + max(12, 27));
        System.out.println("sqrt(81) = " + sqrt(81));

        // Nom pleinement qualifié (utile en cas de conflit de noms)
        java.util.Date date = new java.util.Date(0L);
        System.out.println("Timestamp 0 : " + date.getTime());
    }
}
`,
          expected: `java.lang est importé automatiquement
Modules : [Java SE, Maven, JDBC]
max(12, 27) = 27
sqrt(81) = 9.0
Timestamp 0 : 0
`,
          note: 'Dans le playground, tous les fichiers sont fusionnés dans le package par défaut ; les imports des fichiers secondaires sont regroupés en tête. En projet Maven, respectez la correspondance `package` ↔ arborescence.'
        }
      ]
    }
  ]
});
