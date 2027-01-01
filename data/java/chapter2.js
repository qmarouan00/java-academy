window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch2',
  number: 2,
  title: 'Programmation orientée objet en Java',
  duration: '4 h 00',
  description: 'Maîtriser les 4 piliers de la POO en Java : classes, objets, constructeurs, encapsulation, this/static/final, héritage, polymorphisme, classes abstraites, interfaces et packages.',
  topics: [
    {
      id: 'ch2-classes-objets',
      title: 'Concepts POO, classes, objets et constructeurs',
      content: `## L'essentiel

- **4 piliers de la POO** : **Encapsulation** (protéger l’état), **Héritage** (\`extends\`, réutiliser), **Polymorphisme** (comportement adapté au type réel), **Abstraction** (\`abstract class\`, \`interface\`).
- **Classe vs Objet** : une classe est le modèle (attributs + méthodes) ; un objet est une instance concrète créée avec \`new\`, disposant de sa propre copie des attributs d’instance.
- **Constructeur** : porte le **nom exact de la classe**, sans **aucun type de retour** (pas même \`void\`). Dès qu’un constructeur est écrit, le constructeur par défaut implicite disparaît.
- **Surcharge et chaînage** : une classe peut avoir plusieurs constructeurs ; \`this(...)\` appelle un autre constructeur de la même classe et doit être la **première instruction**.

## Définir une classe et instancier des objets

\`\`\`java
public class Etudiant {
    private String matricule;
    private String nom;
    private double moyenne;

    public Etudiant(String matricule, String nom, double moyenne) {
        this.matricule = matricule;
        this.nom = nom;
        this.moyenne = moyenne;
    }

    // Surcharge + chaînage via this(...)
    public Etudiant(String matricule, String nom) {
        this(matricule, nom, 0.0);
    }

    public String getNom() { return nom; }
}
\`\`\`

| Élément | Rôle | Valeur par défaut |
|---|---|---|
| **Attribut d’instance** | État propre à chaque objet (sur le tas) | \`0\`, \`0.0\`, \`false\`, \`null\` |
| **Variable locale** | Donnée temporaire dans une méthode (sur la pile) | **Aucune** (initialisation obligatoire) |
| **Constructeur** | Initialise l’objet lors du \`new\` | Fourni vide si aucun n’est déclaré |

## Les 4 piliers en un coup d’œil

:::diagram
dir: TB
node abs "Abstraction" [accent]
  sub: abstract / interface
  sub: « Quoi faire ? »
node her "Héritage"
  sub: « est un » · extends
node poly "Polymorphisme" [green]
  sub: « liaison dynamique »
node enc "Encapsulation" [amber]
  sub: « private + getters/setters »

abs -> her
abs -> poly
abs -> enc
:::

:::exam Règles d’examen sur les constructeurs
- Écrire \`public void Etudiant()\` définit une **méthode ordinaire**, pas un constructeur !
- \`this(...)\` et \`super(...)\` doivent tous deux être la **première ligne** d’un constructeur : ils sont donc mutuellement exclusifs.
- Déclarer \`Etudiant e;\` sans \`new\` laisse la référence à \`null\` : tout appel \`e.getNom()\` lève \`NullPointerException\`.
:::

:::piege Disparition du constructeur par défaut
Si vous déclarez uniquement \`public Etudiant(String nom)\`, alors \`new Etudiant()\` ne compile plus : il faut le déclarer explicitement si vous en avez besoin.
:::`,
      examples: [
        {
          id: 'ch2-compte',
          title: 'Classe Etudiant et Compte : instanciation et chaînage this(...)',
          code: `public class Main {
    static class Etudiant {
        private final String matricule;
        private final String nom;
        private double moyenne;

        Etudiant(String matricule, String nom, double moyenne) {
            this.matricule = matricule;
            this.nom = nom;
            this.moyenne = moyenne;
        }

        Etudiant(String matricule, String nom) {
            this(matricule, nom, 0.0); // chaînage vers le constructeur principal
        }

        void setMoyenne(double moyenne) { this.moyenne = moyenne; }

        @Override
        public String toString() {
            return matricule + " | " + nom + " | moyenne = " + moyenne;
        }
    }

    static class Compte {
        private final int code;
        private double solde;

        Compte(int code, double solde) {
            this.code = code;
            this.solde = solde;
        }

        void verser(double montant) {
            if (montant > 0) solde += montant;
        }

        String etat() {
            return "Compte #" + code + " : solde = " + solde + " DH";
        }
    }

    public static void main(String[] args) {
        Etudiant e1 = new Etudiant("E001", "Amine", 14.5);
        Etudiant e2 = new Etudiant("E002", "Sara");
        e2.setMoyenne(16.0);
        System.out.println(e1);
        System.out.println(e2);

        Compte c1 = new Compte(1, 5000);
        Compte c2 = new Compte(2, 6000);
        c1.verser(3000);
        System.out.println(c1.etat());
        System.out.println(c2.etat());
    }
}
`,
          expected: `E001 | Amine | moyenne = 14.5
E002 | Sara | moyenne = 16.0
Compte #1 : solde = 8000.0 DH
Compte #2 : solde = 6000.0 DH
`,
          note: 'Chaque instance (`e1`/`e2`, `c1`/`c2`) possède son propre état indépendant en mémoire. Le constructeur à 2 arguments délègue au constructeur principal grâce à `this(...)`.'
        }
      ]
    },
    {
      id: 'ch2-acces',
      title: 'Encapsulation et modificateurs d’accès',
      content: `## L'essentiel

- **Encapsulation** : déclarer les attributs en \`private\` et contrôler leur lecture/modification par des accesseurs (**getters**) et mutateurs (**setters**) avec validation.
- **4 niveaux de visibilité** (du plus restrictif au plus large) : \`private\` → *(par défaut / package)* → \`protected\` → \`public\`.
- **Principe du moindre privilège** : attributs toujours \`private\`, méthodes \`public\` uniquement lorsqu’elles font partie de l’interface utile de la classe.
- Les champs \`private\` d’une classe mère ne sont **pas accessibles directement** dans une sous-classe : passer par \`getters\`/\`setters\` ou \`protected\`.

## Tableau des modificateurs d’accès

| Modificateur | Même classe | Même package | Sous-classe (autre package) | Partout |
|---|:---:|:---:|:---:|:---:|
| \`private\` | Oui | Non | Non | Non |
| *(par défaut)* | Oui | Oui | Non | Non |
| \`protected\` | Oui | Oui | Oui | Non |
| \`public\` | Oui | Oui | Oui | Oui |

## Validation dans les setters

\`\`\`java
public class Etudiant {
    private String nom;
    private double moyenne;

    public String getNom() { return nom; }

    public void setMoyenne(double m) {
        if (m >= 0 && m <= 20) {
            this.moyenne = m;
        } else {
            throw new IllegalArgumentException("Moyenne invalide : " + m);
        }
    }
}
\`\`\`

En passant par \`setMoyenne\`, aucun code externe ne peut mettre l’objet dans un état incohérent (ex. une moyenne de \`25\` ou \`-3\`). Un attribut doté d’un getter sans setter devient **en lecture seule**.

:::exam À retenir pour l’examen
- Savoir reproduire de mémoire le tableau des 4 modificateurs (\`private\`, défaut, \`protected\`, \`public\`).
- Un constructeur \`private\` empêche toute instanciation externe (classes utilitaires comme \`Math\`, ou pattern Singleton).
- Dans le TD 2 du cours, \`Personne.setNom()\` vérifie \`nom == null || nom.trim().isEmpty()\` et lève \`IllegalArgumentException\`.
:::

:::piege protected hors du package
Dans une sous-classe située dans un **autre package**, un attribut \`protected\` est accessible via \`this\` (héritage), mais pas directement sur une instance quelconque de la superclasse.
:::

:::source Support officiel · CH2 POO en Java (Diapo 12)
- assets/java/cours/ch2-p12-encapsulation.webp | Diapo 12 : Encapsulation et tableau des modificateurs d’accès
:::`,
      examples: [
        {
          id: 'ch2-acces-demo',
          title: 'Encapsulation avec validation et visibilité protected',
          code: `public class Main {
    static class Personne {
        private String nom;          // protégé par encapsulation
        protected String statut = "Membre FST";

        Personne(String nom) {
            setNom(nom);
        }

        public String getNom() { return nom; }

        public void setNom(String nom) {
            if (nom == null || nom.trim().isEmpty()) {
                throw new IllegalArgumentException("Nom obligatoire");
            }
            this.nom = nom.trim();
        }
    }

    static class Etudiant extends Personne {
        private double moyenne;

        Etudiant(String nom, double moyenne) {
            super(nom);
            this.statut = "Étudiant IIDL"; // protected accessible dans la sous-classe
            setMoyenne(moyenne);
        }

        public void setMoyenne(double m) {
            if (m < 0 || m > 20) {
                throw new IllegalArgumentException("Moyenne hors [0, 20] : " + m);
            }
            this.moyenne = m;
        }

        public String fiche() {
            return getNom() + " (" + statut + ") — moyenne : " + moyenne + "/20";
        }
    }

    public static void main(String[] args) {
        Etudiant e = new Etudiant("  Amine Benali  ", 15.5);
        System.out.println(e.fiche());
        try {
            e.setMoyenne(24.0);
        } catch (IllegalArgumentException ex) {
            System.out.println("Refusé par le setter : " + ex.getMessage());
        }
        System.out.println("État inchangé : " + e.fiche());
    }
}
`,
          expected: `Amine Benali (Étudiant IIDL) — moyenne : 15.5/20
Refusé par le setter : Moyenne hors [0, 20] : 24.0
État inchangé : Amine Benali (Étudiant IIDL) — moyenne : 15.5/20
`,
          note: 'L’attribut `moyenne` étant `private`, le setter `setMoyenne` bloque toute valeur invalide et préserve l’intégrité de l’objet. `statut` (`protected`) reste modifiable directement dans la sous-classe.'
        }
      ]
    },
    {
      id: 'ch2-static-final',
      title: 'Mots-clés this, static et final',
      content: `## L'essentiel

- **\`this\`** : désigne l’instance courante ; lève l’ambiguïté entre attribut et paramètre (\`this.nom = nom;\`) ou chaîne un autre constructeur (\`this(...)\`).
- **\`static\`** : appartient à la **classe** (une seule copie partagée par toutes les instances). Une méthode \`static\` s’appelle par \`Classe.methode()\` et **n’a pas accès à \`this\`** ni aux attributs d’instance.
- **\`final\`** a trois effets distincts :
  - **variable \`final\`** : constante non réassignable (souvent \`public static final\`) ;
  - **méthode \`final\`** : ne peut plus être redéfinie (\`@Override\`) dans une sous-classe ;
  - **classe \`final\`** : ne peut pas être héritée (ex. \`String\`, \`Math\`, \`Integer\`).

## static vs membre d’instance

| Critère | Membre d’instance | Membre \`static\` |
|---|---|---|
| Appartient à | Chaque objet créé via \`new\` | La classe (unique en mémoire) |
| Appel recommandé | \`objet.methode()\` | \`Classe.methode()\` |
| Accès à \`this\` | Oui | **Non** |
| Redéfinition (\`@Override\`) | Oui | **Non** (masquage uniquement) |

## Les trois portées de final

\`\`\`java
public final class ConstantesFST {                    // classe non héritable
    public static final double SEUIL_ADMISSION = 10.0; // constante de classe
    private final String code;                         // blank final : initialisé dans le constructeur

    public ConstantesFST(String code) { this.code = code; }
    public final String getCode() { return code; }     // méthode non redéfinissable
}
\`\`\`

:::exam À retenir pour l’examen
- Depuis \`main\` (qui est \`static\`), impossible d’appeler une méthode d’instance sans créer un objet.
- Un attribut \`final\` n’est pas forcément \`static\` : \`private final String cne;\` est propre à chaque étudiant mais figé après construction.
- \`final\` sur une référence (\`final List<String> l = new ArrayList<>();\`) interdit de réaffecter \`l\`, **mais autorise** \`l.add("Java")\` car l’objet pointé reste mutable.
:::

:::piege Piège classique
Confondre \`final\` (valeur/héritage figé) et \`static\` (partagé par toute la classe). Une constante de classe combine les deux : \`public static final\`.
:::`,
      examples: [
        {
          id: 'ch2-static-demo',
          title: 'Compteur static, constante final et référence finale mutable',
          code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    static final class Etudiant {
        public static final double SEUIL_ADMISSION = 10.0;
        private static int compteur = 0;

        private final int id;
        private final String nom;
        private final List<Double> notes = new ArrayList<>();

        Etudiant(String nom) {
            this.id = ++compteur;
            this.nom = nom;
        }

        public static int getTotalEtudiants() { return compteur; }

        public final void ajouterNote(double n) {
            notes.add(n); // la référence 'notes' est final, mais la liste reste mutable
        }

        public double moyenne() {
            double s = 0;
            for (double n : notes) s += n;
            return notes.isEmpty() ? 0 : s / notes.size();
        }

        @Override
        public String toString() {
            double m = moyenne();
            return "#" + id + " " + nom + " -> moy=" + m + " (" + (m >= SEUIL_ADMISSION ? "Admis" : "Ajourné") + ")";
        }
    }

    public static void main(String[] args) {
        Etudiant e1 = new Etudiant("Amine");
        e1.ajouterNote(14.0);
        e1.ajouterNote(16.0);
        Etudiant e2 = new Etudiant("Sara");
        e2.ajouterNote(8.5);
        e2.ajouterNote(9.5);

        System.out.println(e1);
        System.out.println(e2);
        System.out.println("Total instances (static) : " + Etudiant.getTotalEtudiants());
    }
}
`,
          expected: `#1 Amine -> moy=15.0 (Admis)
#2 Sara -> moy=9.0 (Ajourné)
Total instances (static) : 2
`,
          note: '`compteur` est `static` (partagé par tous les `Etudiant`), `id` est `final` (figé par objet), et `notes` montre qu’une référence `final` permet toujours de modifier le contenu de la liste.'
        }
      ]
    },
    {
      id: 'ch2-heritage',
      title: 'Héritage (extends, super) et surcharge vs redéfinition',
      content: `## L'essentiel

- **\`extends\`** crée une relation « **est un** » (*IS-A*) : une sous-classe hérite des attributs et méthodes non privés de sa classe mère.
- Java n’autorise que l’**héritage simple de classes** (une seule superclasse), et toute classe hérite implicitement de \`java.lang.Object\`.
- **\`super(...)\`** appelle le constructeur de la classe mère et doit être la **première instruction** du constructeur de la sous-classe ; **\`super.methode()\`** réutilise le comportement hérité.
- **Surcharge (*overload*)** = même nom, signatures différentes (compilation). **Redéfinition (*override*)** = même signature dans une sous-classe, annotée \`@Override\` (exécution).

## Héritage avec extends et super

\`\`\`java
public class Personne {
    protected String nom;
    public Personne(String nom) { this.nom = nom; }
    public void afficher() { System.out.println("Personne : " + nom); }
}

public class Etudiant extends Personne {
    private String matricule;
    public Etudiant(String nom, String matricule) {
        super(nom);               // obligatoire en 1re ligne
        this.matricule = matricule;
    }
    @Override
    public void afficher() {
        super.afficher();         // complète le comportement du parent
        System.out.println("Matricule : " + matricule);
    }
}
\`\`\`

## Surcharge (overload) vs Redéfinition (override)

| Critère | Surcharge (*overload*) | Redéfinition (*override*) |
|---|---|---|
| Où ? | Même classe (ou sous-classe) | Uniquement dans une **sous-classe** |
| Signature | **Paramètres différents** | **Signature exacte identique** |
| Type de retour | Peut différer | Identique (ou sous-type covariant) |
| Résolution | À la **compilation** | À l’**exécution** (polymorphisme) |
| Annotation | Aucune | \`@Override\` (vérifiée par \`javac\`) |

:::exam Règles d’examen
- Les **constructeurs ne sont pas hérités** : si la classe mère n’a pas de constructeur sans paramètre, la sous-classe **doit** appeler \`super(args...)\` explicitement, sinon erreur de compilation.
- On ne peut jamais redéfinir une méthode \`private\`, \`static\` ou \`final\`, ni réduire sa visibilité (ex. passer de \`public\` à \`protected\`).
- Utilisez la **composition** (« a un », ex. \`Filiere\` contient des \`Module\`) plutôt que l’héritage quand la relation n’est pas « est un ».
:::

:::piege Oubli de @Override
Sans \`@Override\`, une faute de frappe sur le nom ou les paramètres crée silencieusement une **nouvelle méthode** au lieu de redéfinir celle du parent. Ajoutez toujours \`@Override\`.
:::

:::source Support officiel · CH2 POO en Java (Diapo 25)
- assets/java/cours/ch2-p25-overload-override.webp | Diapo 25 : Surcharge (overload) vs Redéfinition (override)
:::`,
      examples: [
        {
          id: 'ch2-heritage-demo',
          title: 'Hiérarchie Personne → Etudiant → EtudiantBoursier avec super et @Override',
          code: `public class Main {
    static class Personne {
        protected final String nom;
        protected final String prenom;

        Personne(String nom, String prenom) {
            this.nom = nom;
            this.prenom = prenom;
        }

        public String decrire() {
            return prenom + " " + nom;
        }
    }

    static class Etudiant extends Personne {
        private final String cne;

        Etudiant(String nom, String prenom, String cne) {
            super(nom, prenom);
            this.cne = cne;
        }

        @Override
        public String decrire() {
            return super.decrire() + " [CNE=" + cne + "]";
        }
    }

    static class Professeur extends Personne {
        private final String specialite;

        Professeur(String nom, String prenom, String specialite) {
            super(nom, prenom);
            this.specialite = specialite;
        }

        @Override
        public String decrire() {
            return "Pr. " + super.decrire() + " (" + specialite + ")";
        }
    }

    public static void main(String[] args) {
        Personne p = new Personne("Alami", "Karim");
        Etudiant e = new Etudiant("Benali", "Amine", "P130045");
        Professeur pr = new Professeur("Abdoun", "Otman", "Génie Logiciel");

        System.out.println(p.decrire());
        System.out.println(e.decrire());
        System.out.println(pr.decrire());
        System.out.println("e instanceof Personne : " + (e instanceof Personne));
    }
}
`,
          expected: `Karim Alami
Amine Benali [CNE=P130045]
Pr. Otman Abdoun (Génie Logiciel)
e instanceof Personne : true
`,
          note: 'Les sous-classes `Etudiant` et `Professeur` appellent `super(nom, prenom)` en première ligne du constructeur et complètent `decrire()` via `super.decrire()`.'
        }
      ]
    },
    {
      id: 'ch2-polymorphisme',
      title: 'Polymorphisme, liaison dynamique et instanceof',
      content: `## L'essentiel

- Le **polymorphisme** permet de manipuler des objets de sous-classes différentes via une référence de leur **classe mère** (ou interface) : la méthode exécutée dépend du **type réel** de l’objet (**liaison dynamique**).
- Le **type déclaré** (référence) contrôle les méthodes visibles à la **compilation** ; le **type réel** (\`new ...\`) détermine l’implémentation exécutée à l’**exécution**.
- **Upcast** (sous-classe → superclasse) : implicite et toujours sûr. **Downcast** (superclasse → sous-classe) : explicite, à sécuriser avec **\`instanceof\`**.
- En Java 16+, le *pattern matching* simplifie le downcast : \`if (p instanceof Etudiant e) { ... }\`.

## Liaison dynamique en action

\`\`\`java
Personne[] personnes = {
    new Etudiant("Amine", "E001"),
    new Professeur("Rachid", "Java")
};

for (Personne p : personnes) {
    p.afficher(); // appelle Etudiant.afficher() puis Professeur.afficher()
}
\`\`\`

Ce mécanisme rend le code extensible : ajouter une nouvelle sous-classe \`Administrateur\` ne nécessite aucune modification de la boucle. C’est la base des architectures **DAO** et **MVC** vues en Élément 3.

## Upcast, Downcast et instanceof

| Conversion | Syntaxe | Sécurité |
|---|---|---|
| **Upcast** | \`Personne p = new Etudiant(...);\` | Automatique, jamais d’erreur |
| **Downcast sécurisé** | \`if (p instanceof Etudiant e) { ... }\` | Vérifie le type réel avant accès |
| **Downcast risqué** | \`Etudiant e = (Etudiant) p;\` | Lève \`ClassCastException\` si \`p\` n’est pas un \`Etudiant\` |

:::exam Pièges fréquents à l’examen
- Les méthodes \`static\`, \`private\` et \`final\` **ne sont pas polymorphes** : elles sont résolues à la compilation selon le type déclaré.
- Les **attributs** ne sont pas polymorphes non plus : évitez de redéclarer un attribut portant le même nom que celui de la classe mère.
- Si \`Personne p = new Etudiant(...);\`, appeler \`p.getCne()\` (méthode spécifique à \`Etudiant\`) **ne compile pas** sans downcast après vérification \`instanceof\`.
:::

:::astuce Pourquoi c’est fondamental ?
Le polymorphisme évite les chaînes de \`if/else\` sur le type d’un objet : chaque sous-classe porte son propre comportement redéfini.
:::`,
      examples: [
        {
          id: 'ch2-polymorphisme-demo',
          title: 'Liaison dynamique sur un tableau de Personne et pattern instanceof',
          code: `import java.util.List;

public class Main {
    static abstract class Personne {
        protected final String nom;
        Personne(String nom) { this.nom = nom; }
        abstract String role();
        String resume() { return nom + " -> " + role(); }
    }

    static class Etudiant extends Personne {
        private final String filiere;
        Etudiant(String nom, String filiere) { super(nom); this.filiere = filiere; }
        @Override String role() { return "Étudiant (" + filiere + ")"; }
        String getFiliere() { return filiere; }
    }

    static class Professeur extends Personne {
        private final String departement;
        Professeur(String nom, String departement) { super(nom); this.departement = departement; }
        @Override String role() { return "Professeur [" + departement + "]"; }
    }

    static class Administrateur extends Personne {
        private final String service;
        Administrateur(String nom, String service) { super(nom); this.service = service; }
        @Override String role() { return "Administrateur - " + service; }
    }

    public static void main(String[] args) {
        List<Personne> acteurs = List.of(
            new Etudiant("Amine", "IIDL"),
            new Professeur("Dr. Rachid", "Informatique"),
            new Administrateur("Mme Salma", "Service APOGEE")
        );

        int nbEtudiants = 0;
        for (Personne p : acteurs) {
            System.out.println(p.resume()); // liaison dynamique sur role()
            if (p instanceof Etudiant e) {
                nbEtudiants++;
                System.out.println("  -> inscrit en filière " + e.getFiliere());
            }
        }
        System.out.println("Nombre d'étudiants détectés : " + nbEtudiants);
    }
}
`,
          expected: `Amine -> Étudiant (IIDL)
  -> inscrit en filière IIDL
Dr. Rachid -> Professeur [Informatique]
Mme Salma -> Administrateur - Service APOGEE
Nombre d'étudiants détectés : 1
`,
          note: 'La boucle traite uniformément tous les acteurs de la faculté comme des `Personne`. `p.resume()` invoque dynamiquement le `role()` de chaque sous-classe, et `instanceof Etudiant e` évite tout `ClassCastException`.'
        }
      ]
    },
    {
      id: 'ch2-abstrait-interfaces',
      title: 'Classes abstraites vs interfaces (default et static)',
      content: `## L'essentiel

- **Classe abstraite (\`abstract class\`)** : non instanciable, peut contenir attributs d’instance, constructeurs, méthodes concrètes et méthodes \`abstract\` (sans corps). Relation **« est un »** forte, **héritage simple** uniquement.
- **Interface (\`interface\`)** : définit un **contrat de comportement** (« peut faire » : \`Authentifiable\`, \`Comparable\`). **Implémentation multiple** possible (\`implements A, B\`).
- **Java 8+** : une interface peut contenir des méthodes \`default\` (avec corps, héritées et redéfinissables) et \`static\` (appelées via \`NomInterface.methode()\`).
- Toutes les méthodes abstraites d’une interface sont implicitement \`public abstract\`, et ses champs sont \`public static final\`.

## Classe abstraite vs Interface : tableau comparatif

| Critère | Classe abstraite | Interface |
|---|---|---|
| Instanciation directe | Interdite (\`new\` impossible) | Interdite |
| Héritage / implémentation | **Simple** (\`extends\`, une seule) | **Multiple** (\`implements\`, plusieurs) |
| Attributs d’instance | Oui (état partagé) | Non (uniquement constantes \`public static final\`) |
| Constructeur | Oui (appelé via \`super()\`) | Non |
| Méthodes avec corps | Oui (méthodes concrètes) | Oui (\`default\`, \`static\`, \`private\` Java 9+) |
| Sémantique | **« est un »** (\`Etudiant\` est une \`Personne\`) | **« peut faire »** (\`Enseignant\` est \`Authentifiable\`) |

## Exemple issu du cours (Personne + Authentifiable)

\`\`\`java
public interface Authentifiable {
    boolean seConnecter(String motDePasse);
    default void deconnecter() {
        System.out.println("Déconnexion effectuée.");
    }
}

public abstract class Personne {
    protected String nom;
    public Personne(String nom) { this.nom = nom; }
    public abstract String getRole();
}

public class Enseignant extends Personne implements Authentifiable {
    private String motDePasse;
    public Enseignant(String nom, String motDePasse) {
        super(nom);
        this.motDePasse = motDePasse;
    }
    @Override public String getRole() { return "Enseignant"; }
    @Override public boolean seConnecter(String mdp) { return this.motDePasse.equals(mdp); }
}
\`\`\`

:::exam Question fréquente à l’examen (ex. Examen Normale 2026 Q8)
Sachez comparer **classe abstraite vs interface** sur 4 critères précis (héritage simple vs multiple, état/attributs, constructeur, sémantique *est-un* vs *peut-faire*) et illustrer par un exemple concret (ex. \`Personne\` / \`Authentifiable\` ou \`Produit\` / \`Promotionnable\`).
:::

:::piege Conflit de méthodes default
Si une classe implémente deux interfaces possédant la **même méthode \`default\`**, la compilation échoue tant que la classe ne redéfinit pas explicitement cette méthode (elle peut déléguer via \`InterfaceA.super.methode()\`).
:::

:::source Support officiel · CH2 POO en Java (Diapos 30 & 35)
- assets/java/cours/ch2-p30-interfaces.webp | Diapo 30 : Interfaces en Java (méthodes abstraites, default et static)
- assets/java/cours/ch2-p35-synthese.webp | Diapo 35 : Synthèse complète du Chapitre 2 (POO)
:::`,
      examples: [
        {
          id: 'ch2-abstrait-interfaces-demo',
          title: 'Classe abstraite Personne + interface Authentifiable (default & static)',
          code: `public class Main {
    interface Authentifiable {
        boolean seConnecter(String motDePasse);

        default String deconnecter(String nom) {
            return "Déconnexion de " + nom;
        }

        static boolean motDePasseRobuste(String mdp) {
            return mdp != null && mdp.length() >= 6;
        }
    }

    static abstract class Personne {
        protected final String nom;
        protected Personne(String nom) { this.nom = nom; }
        public abstract String getRole();
        public String presenter() { return nom + " - " + getRole(); }
    }

    static class Enseignant extends Personne implements Authentifiable {
        private final String motDePasse;

        Enseignant(String nom, String motDePasse) {
            super(nom);
            this.motDePasse = motDePasse;
        }

        @Override public String getRole() { return "Enseignant"; }
        @Override public boolean seConnecter(String mdp) { return this.motDePasse.equals(mdp); }
    }

    public static void main(String[] args) {
        Enseignant ens = new Enseignant("Pr. Rachid", "fst2026");
        System.out.println(ens.presenter());
        System.out.println("Mot de passe robuste ? " + Authentifiable.motDePasseRobuste("fst2026"));
        System.out.println("Connexion erronée : " + ens.seConnecter("1234"));
        System.out.println("Connexion valide : " + ens.seConnecter("fst2026"));
        System.out.println(ens.deconnecter(ens.nom));
    }
}
`,
          expected: `Pr. Rachid - Enseignant
Mot de passe robuste ? true
Connexion erronée : false
Connexion valide : true
Déconnexion de Pr. Rachid
`,
          note: '`Personne` factorise l’état commun (`nom`) et la méthode concrète `presenter()`. `Authentifiable` définit le contrat de connexion, enrichi d’une méthode `default` héritée et d’une méthode `static` utilitaire.'
        }
      ]
    },
    {
      id: 'ch2-packages',
      title: 'Packages, imports et organisation d’un projet',
      content: `## L'essentiel

- Un **package** est un espace de noms qui regroupe les classes par responsabilité et évite les conflits de noms (ex. \`ma.uae.gestion.model\`).
- La directive \`package\` est toujours la **première instruction** du fichier et correspond exactement à l’**arborescence des dossiers**.
- **\`java.lang\`** (\`String\`, \`System\`, \`Math\`, \`Object\`, \`Integer\`…) et les classes du **même package** sont accessibles sans \`import\`.
- Organisation recommandée pour le projet fil rouge : \`model\`, \`dao\`, \`service\`, \`controller\`, \`view\`, \`util\`, \`exception\`.

## Découpage par responsabilité

:::diagram
type: tree
- src/main/java/ma/uae/gestion/ [accent]
  - Main.java :: package ma.uae.gestion;
  - model/
    - Personne.java :: package ma.uae.gestion.model;
    - Etudiant.java
  - dao/
    - EtudiantDAO.java :: package ma.uae.gestion.dao;
  - service/
    - GestionEtudiants.java :: package ma.uae.gestion.service;
  - util/
    - FichierUtil.java :: package ma.uae.gestion.util;
:::

## Règles des imports

\`\`\`java
package ma.uae.gestion.service;

import java.util.List;                    // import ciblé (recommandé)
import java.util.ArrayList;
import ma.uae.gestion.model.Etudiant;
import static java.lang.Math.max;         // import statique d'une méthode
\`\`\`

- \`import java.util.*;\` importe uniquement les classes directement dans \`java.util\`, **pas** les sous-packages comme \`java.util.concurrent\`.
- En cas de conflit (ex. \`java.util.Date\` vs \`java.sql.Date\`, très fréquent en JDBC !), importez l’une des deux et utilisez le **nom pleinement qualifié** pour l’autre.

:::exam À retenir pour l’examen
- Convention de nommage : tout en **minuscules**, nom de domaine inversé (\`ma.fst.serie4\`, \`ma.uae.gestion\`).
- Ordre obligatoire dans un fichier \`.java\` : 1) \`package\` (0 ou 1), 2) \`import\` (0 ou n), 3) déclaration de classe/interface.
- En JDBC (CH5), faites attention au conflit entre \`java.util.Date\` et \`java.sql.Date\`.
:::

:::piege Incohérence package / dossier
Déclarer \`package ma.fst.serie4;\` dans un fichier placé ailleurs que dans \`src/main/java/ma/fst/serie4/\` provoque une erreur de compilation ou d’exécution.
:::`,
      examples: [
        {
          id: 'ch2-packages-demo',
          title: 'java.lang implicite, import statique et conflit java.util.Date / java.sql.Date',
          code: `import static java.lang.Math.max;
import static java.lang.Math.round;

import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        // java.lang est importé automatiquement (String, System, Math)
        String packageCible = "ma.uae.gestion.model";
        System.out.println("Package métier : " + packageCible);

        List<String> couches = new ArrayList<>();
        couches.add("model");
        couches.add("dao");
        couches.add("service");
        couches.add("view");
        System.out.println("Couches du projet : " + couches);

        // Import statique : appel direct sans préfixe Math.
        System.out.println("max(12, 18) = " + max(12, 18) + " ; round(14.6) = " + round(14.6));

        // Noms pleinement qualifiés pour éviter tout conflit entre util.Date et sql.Date
        java.util.Date dateUtil = new java.util.Date(0L);
        java.sql.Date dateSql = new java.sql.Date(0L);
        System.out.println("Même epoch (ms) : " + (dateUtil.getTime() == dateSql.getTime()));
    }
}
`,
          expected: `Package métier : ma.uae.gestion.model
Couches du projet : [model, dao, service, view]
max(12, 18) = 18 ; round(14.6) = 15
Même epoch (ms) : true
`,
          note: 'Les classes de `java.lang` ne nécessitent aucun `import`. En JDBC, qualifier `java.sql.Date` évite l’ambiguïté avec `java.util.Date`.'
        }
      ]
    },
    {
      id: 'ch2-td-examen',
      title: 'TD 1, TD 2 et examen : POO appliquée (Employe, Personne, Store)',
      content: `## L'essentiel

:::enonce TD 1 (Ex. 6 & 7) & TD 2 : POO appliquée
Exercices de programmation orientée objet issus des séries officielles (FST Tétouan).

### TD 1 : Exercice 6, Gestion des Étudiants
Créer une classe \`Etudiant\` (\`nom\`, \`age\`, \`moyenne\`) avec un constructeur, \`afficherDetails()\` et \`estAdmis()\` (\`true\` si \`moyenne >= 10\`). Dans \`main\`, créer plusieurs objets et afficher s'ils sont admis.

### TD 1 : Exercice 7, Gestion des Employés et Managers
Créer \`Employe\` (\`nom\`, \`prenom\`, \`salaire\`), puis \`Manager\` qui hérite d'\`Employe\` avec un attribut \`prime\`, un constructeur appelant \`super(...)\` et \`afficherDetails()\` redéfinie. Dans \`Main\`, utiliser un tableau polymorphe \`Employe[]\`.

### TD 2 : Modélisation Gestion Universitaire
Créer une classe abstraite \`Personne\` (\`identifiant\`, \`nom\`, \`prenom\`) spécialisée en \`Etudiant\`, \`Professeur\` et \`Administrateur\`, avec encapsulation, surcharge de constructeur et redéfinition d'\`afficherInformations()\`.
:::

:::enonce Examen Normale 2026 : Classe abstraite vs Interface (Q8 · 2 pts)
Question de POO issue de l'examen final 2026 (FST Tétouan).

### Question 8 : Classe abstraite vs Interface (2 pts)
Indiquez les différences entre une classe abstraite et une interface en Java. Illustrez votre réponse avec un exemple issu de la gestion des produits dans le Store.
:::

:::correction Examen Normale 2026 : Q8 (Classe abstraite vs Interface)
1. **Différences clés** :
   - Une **classe abstraite** (\`extends\`, héritage simple) peut avoir des **attributs d’instance**, un **constructeur** et des méthodes concrètes ; elle exprime une relation **« est un »**.
   - Une **interface** (\`implements\`, implémentation multiple) ne possède ni constructeur ni état d’instance (seulement des constantes et méthodes \`abstract\`/\`default\`/\`static\`) ; elle exprime une **capacité** (« peut faire »).
2. **Illustration Store** :
   - \`abstract class Produit\` factorise \`idPrd\`, \`nomPrd\`, \`prix\` et impose \`abstract double calculerPrixFinal()\`.
   - \`interface Promotionnable\` définit le contrat \`double appliquerPromo(int pourcentage)\` que seuls certains produits choisissent d’implémenter.

\`\`\`java
interface Promotionnable {
    double appliquerPromo(int pourcentage);
}

abstract class Produit {
    protected String nomPrd;
    protected double prix;
    protected Produit(String nomPrd, double prix) {
        this.nomPrd = nomPrd;
        this.prix = prix;
    }
    public abstract double calculerPrixFinal();
}
\`\`\`
:::

:::exam Astuce de rédaction à l’examen
Dans l’exercice 7 du TD 1, le sujet dit « surcharge la méthode \`afficherDetails()\` » : en termes stricts Java, il s’agit bien d’une **redéfinition (\`@Override\`)** car la signature est identique dans la sous-classe \`Manager\`. Mentionner \`@Override\` et \`super.afficherDetails()\` montre votre maîtrise.
:::

:::source Énoncés officiels · TD 1 & TD 2 Java
- assets/java/tds/td1-java.webp | Énoncé officiel TD N°1 Java
- assets/java/tds/td2-java.webp | Énoncé officiel TD N°2 Java (POO & Collections)
:::`,
      examples: [
        {
          id: 'ch2-td-examen-demo',
          title: 'Corrigé TD 1 (Employe/Manager) et Examen Q8 (Produit/Promotionnable)',
          code: `import java.util.Locale;

public class Main {
    // --- TD 1 Exercice 7 (TP 9) ---
    static class Employe {
        protected final String nom;
        protected final String prenom;
        protected final double salaire;

        Employe(String nom, String prenom, double salaire) {
            this.nom = nom;
            this.prenom = prenom;
            this.salaire = salaire;
        }

        public void afficherDetails() {
            System.out.printf(Locale.ROOT, "Employé : %s %s | Salaire = %.2f DH%n", prenom, nom, salaire);
        }
    }

    static class Manager extends Employe {
        private final double prime;

        Manager(String nom, String prenom, double salaire, double prime) {
            super(nom, prenom, salaire);
            this.prime = prime;
        }

        @Override
        public void afficherDetails() {
            super.afficherDetails();
            System.out.printf(Locale.ROOT, "  -> Prime = %.2f DH | Total = %.2f DH%n", prime, salaire + prime);
        }
    }

    // --- Examen Normale 2026 Q8 : Store ---
    interface Promotionnable {
        double appliquerPromo(int pourcentage);
    }

    static abstract class Produit {
        protected final String nomPrd;
        protected final double prix;
        protected Produit(String nomPrd, double prix) {
            this.nomPrd = nomPrd;
            this.prix = prix;
        }
        public abstract double calculerPrixFinal();
    }

    static class ProduitPromo extends Produit implements Promotionnable {
        private final int tauxPromo;
        ProduitPromo(String nomPrd, double prix, int tauxPromo) {
            super(nomPrd, prix);
            this.tauxPromo = tauxPromo;
        }
        @Override public double appliquerPromo(int p) { return prix * (1.0 - p / 100.0); }
        @Override public double calculerPrixFinal() { return appliquerPromo(tauxPromo); }
    }

    public static void main(String[] args) {
        Employe[] equipe = {
            new Employe("Alami", "Youssef", 8500),
            new Manager("Bennani", "Salma", 12000, 3000)
        };
        for (Employe emp : equipe) emp.afficherDetails();

        Produit p = new ProduitPromo("Clavier Mécanique", 500.0, 20);
        System.out.printf(Locale.ROOT, "Store : %s -> prix final = %.2f DH%n", p.nomPrd, p.calculerPrixFinal());
    }
}
`,
          expected: `Employé : Youssef Alami | Salaire = 8500.00 DH
Employé : Salma Bennani | Salaire = 12000.00 DH
  -> Prime = 3000.00 DH | Total = 15000.00 DH
Store : Clavier Mécanique -> prix final = 400.00 DH
`,
          note: 'Cet exécutable réunit la hiérarchie polymorphe `Employe`/`Manager` du TD 1 (Ex. 7) et l’illustration `Produit`/`Promotionnable` attendue à la question 8 de l’Examen Normale 2026.'
        }
      ]
    }
  ]
});
