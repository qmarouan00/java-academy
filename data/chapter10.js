window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch10',
  number: 10,
  title: 'Design Patterns et Architecture d’Entreprise',
  duration: '3 h 30',
  description: 'Concevoir des applications Java professionnelles : principes SOLID, patrons de création, de structure et de comportement, architecture en couches MVC/Service/Repository et injection de dépendances avec Spring Boot.',
  topics: [
    {
      id: 'ch10-solid',
      title: 'Principes SOLID, couplage et cohésion',
      content: `## Pourquoi des principes de conception ?

Un logiciel doit **changer** sans casser l’existant. Les principes **SOLID** de Robert C. Martin visent deux objectifs mesurables : **réduire le couplage** entre modules et **augmenter la cohésion** à l’intérieur de chaque module.

| Lettre | Principe | Question de contrôle |
|---|---|---|
| **S** | Single Responsibility | « Combien d’acteurs peuvent demander une modification de cette classe ? » |
| **O** | Open/Closed | « Puis-je ajouter un cas sans rouvrir le code existant ? » |
| **L** | Liskov Substitution | « Puis-je remplacer la classe mère par la fille sans surprise ? » |
| **I** | Interface Segregation | « Mon interface impose-t-elle des méthodes inutiles ? » |
| **D** | Dependency Inversion | « Est-ce que je dépends d’une abstraction ou d’un détail ? » |

## SRP — une seule raison de changer

**Définition.** Une classe n’a qu’**une seule responsabilité** : **un seul acteur** (comptabilité, RH, infrastructure) peut demander son évolution.

**Violation / pratique.** Une classe \`Facture\` qui calcule, génère le PDF et envoie l’e-mail a trois acteurs et trois raisons de changer : la découper en \`Facture\`, \`CalculFacture\`, \`GenerateurPdf\` et \`Notificateur\`. SRP ne signifie pas « une méthode par classe » : c’est la **raison de changer** qui compte.

## OCP — ouvert à l’extension, fermé à la modification

**Définition.** Un module doit pouvoir être **étendu** (nouveau comportement) sans être **modifié** (code source existant).

**Violation / pratique.** \`if (type.equals("ETUDIANT")) ... else if (type.equals("PROF")) ...\` oblige à rouvrir la méthode à chaque profil. Introduire une interface \`Tarif\` et une implémentation par profil : ajouter \`TarifBoursier\` ne touche plus au service. Le \`switch\` reste toléré, mais **confiné à la fabrique**.

## LSP — substitution de Liskov

**Définition.** Si \`S\` est un sous-type de \`T\`, tout objet \`S\` doit pouvoir **remplacer** un objet \`T\` sans altérer la correction du programme.

**Violation / pratique.** \`Carre extends Rectangle\` viole le contrat dès que \`setLargeur\` change aussi la hauteur. Une sous-classe ne doit ni renforcer les préconditions, ni affaiblir les postconditions, ni lever une exception non déclarée : préférer la composition ou deux hiérarchies séparées.

## ISP — interfaces ségrégées

**Définition.** Un client ne doit pas dépendre de méthodes qu’il n’utilise pas : mieux vaut **plusieurs interfaces fines** qu’une interface « couteau suisse ».

**Violation / pratique.** \`interface Machine { imprimer(); scanner(); faxer(); }\` force une imprimante simple à implémenter des méthodes inutiles. Séparer \`Imprimante\`, \`Scanner\` et \`Fax\`, puis composer les capacités utiles.

## DIP — inversion de dépendance

**Définition.** Les modules de haut niveau ne dépendent pas des modules de bas niveau ; **les deux dépendent d’abstractions**, qui ne dépendent pas des détails.

**Violation / pratique.** \`ServicePrix\` qui fait \`new RemiseFixe()\` ne peut changer de remise sans recompiler ni se tester sans la vraie classe. Il reçoit une \`Remise\` par **constructeur** : c’est l’**injection de dépendances** (DI). L’**inversion de contrôle** (IoC) pousse la logique plus loin : le framework appelle votre code.

\`\`\`diagram
AVANT : couplage fort                 APRÈS : DIP + OCP
┌──────────────┐                      ┌──────────────┐
│ ServicePrix  │──► RemiseFixe        │ ServicePrix  │──► « interface » Remise
└──────────────┘   (classe concrète)  └──────────────┘         ▲
                                        RemiseFixe ─────────────┤
                                        RemisePourcentage ──────┤
                                        RemiseSeuil ────────────┘
\`\`\`

## Couplage faible, cohésion forte

| Critère | Couplage | Cohésion |
|---|---|---|
| Définition | Degré de dépendance **entre** modules | Degré de lien **interne** d’un module |
| Objectif | Le plus **faible** possible | La plus **forte** possible |
| Symptôme | Changer A casse B | Une classe fait dix choses sans rapport |
| Moyens | Interfaces, DI, événements, façade | SRP, méthodes courtes, noms explicites |

## Composition plutôt qu’héritage

L’héritage crée un couplage **fort** : la sous-classe dépend de l’implémentation de la mère (*fragile base class*). La composition (\`has-a\`) est plus souple : \`class Voiture { private final Moteur moteur; }\` délègue à un objet remplaçable, injecté par constructeur.

## DRY, KISS, YAGNI

- **DRY** : une connaissance, un seul endroit (sans sur-abstraire : règle de trois).
- **KISS** : la solution la plus simple qui marche.
- **YAGNI** : ne codez pas l’extension hypothétique.

:::exam Mnémotechnique
- **SOLID** = **S**RP, **O**CP, **L**SP, **I**SP, **D**IP.
- SRP : **une seule raison de changer** (un seul acteur).
- OCP : **ouvert à l’extension, fermé à la modification**.
- LSP : **la fille remplace la mère** sans casser le contrat.
- ISP : **interfaces fines**, pas de méthodes imposées inutiles.
- DIP : **dépendre d’abstractions**, jamais d’implémentations concrètes.
- Faible couplage + forte cohésion = code testable et maintenable.
:::

:::piege Abus de principes
Trop de SRP produit des classes anémiques, trop d’OCP des abstractions prématurées. Un principe est un **arbitrage**, pas un dogme (YAGNI).
:::`,
      examples: [
        {
          id: 'ch10-solid-demo',
          title: 'DIP + OCP : un service de prix qui dépend d’abstractions',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class Main {
    interface Remise {
        String nom();
        double appliquer(double montant);
    }

    static class RemiseFixe implements Remise {
        private final double montant;
        RemiseFixe(double montant) { this.montant = montant; }
        public String nom() { return "fixe -" + format(montant); }
        public double appliquer(double m) { return Math.max(0, m - montant); }
    }

    static class RemisePourcentage implements Remise {
        private final double taux;
        RemisePourcentage(double taux) { this.taux = taux; }
        public String nom() { return "pourcentage -" + Math.round(taux * 100) + "%"; }
        public double appliquer(double m) { return m * (1 - taux); }
    }

    static class RemiseSeuil implements Remise {
        private final double seuil;
        private final double taux;
        RemiseSeuil(double seuil, double taux) { this.seuil = seuil; this.taux = taux; }
        public String nom() { return "seuil " + format(seuil) + " => -" + Math.round(taux * 100) + "%"; }
        public double appliquer(double m) { return m >= seuil ? m * (1 - taux) : m; }
    }

    interface CanalNotification {
        void envoyer(String message);
    }

    static class CanalConsole implements CanalNotification {
        private final String libelle;
        CanalConsole(String libelle) { this.libelle = libelle; }
        public void envoyer(String message) { System.out.println("  [" + libelle + "] " + message); }
    }

    static class ServicePrix {
        private final List<Remise> remises;
        private final CanalNotification canal;

        ServicePrix(List<Remise> remises, CanalNotification canal) {
            this.remises = remises;
            this.canal = canal;
        }

        double calculer(double prixBrut) {
            double courant = prixBrut;
            StringBuilder detail = new StringBuilder();
            for (Remise r : remises) {
                double avant = courant;
                courant = r.appliquer(courant);
                if (detail.length() > 0) detail.append(" ; ");
                detail.append(r.nom()).append(" ").append(format(avant)).append(" -> ").append(format(courant));
            }
            canal.envoyer("prix final " + format(courant) + " (" + detail + ")");
            return courant;
        }
    }

    static String format(double v) {
        return String.format(Locale.ROOT, "%.2f", v);
    }

    public static void main(String[] args) {
        List<Remise> remises = new ArrayList<>();
        remises.add(new RemisePourcentage(0.10));
        remises.add(new RemiseSeuil(200, 0.05));
        remises.add(new RemiseFixe(15));

        ServicePrix service = new ServicePrix(remises, new CanalConsole("CAISSE"));

        double[] paniers = {100, 250, 80};
        for (double p : paniers) {
            System.out.println("Panier " + format(p));
            service.calculer(p);
        }
    }
}
`,
          expected: `Panier 100.00
  [CAISSE] prix final 75.00 (pourcentage -10% 100.00 -> 90.00 ; seuil 200.00 => -5% 90.00 -> 90.00 ; fixe -15.00 90.00 -> 75.00)
Panier 250.00
  [CAISSE] prix final 198.75 (pourcentage -10% 250.00 -> 225.00 ; seuil 200.00 => -5% 225.00 -> 213.75 ; fixe -15.00 213.75 -> 198.75)
Panier 80.00
  [CAISSE] prix final 57.00 (pourcentage -10% 80.00 -> 72.00 ; seuil 200.00 => -5% 72.00 -> 72.00 ; fixe -15.00 72.00 -> 57.00)
`,
          note: 'Le service ne connaît que les interfaces `Remise` et `CanalNotification` : ajouter une nouvelle remise ne modifie ni `ServicePrix` ni `main` (OCP), et le constructeur injecte les dépendances (DIP). L’ordre des remises est celui de la liste, donc la sortie est parfaitement déterministe.'
        }
      ]
    },
    {
      id: 'ch10-creation',
      title: 'Patrons de création : Singleton, Factory, Builder et Prototype',
      content: `## Les trois familles de patrons du GoF

Les **patrons de conception** (*design patterns*) du Gang of Four (1994) nomment des solutions **réutilisables** à des problèmes récurrents ; ils ne remplacent pas la réflexion.

| Famille | Rôle | Patrons |
|---|---|---|
| **Création** | Créer des objets sans coupler le code à leurs classes concrètes | Singleton, Factory Method, Abstract Factory, Builder, Prototype |
| **Structure** | Composer objets et classes en structures souples | Adapter, Decorator, Facade, Proxy, Composite, Bridge, Flyweight |
| **Comportement** | Répartir responsabilités et algorithmes entre objets | Strategy, Observer, Template Method, Command, State, Chain of Responsibility, Iterator, Mediator |

## Singleton — une instance unique

**Intention.** Garantir qu’une classe n’a **qu’une seule instance** et fournir un point d’accès global.

| Variante | Thread-safe | Lazy | Remarque |
|---|---|---|---|
| Champ \`static final\` (eager) | Oui | Non | Simple, créé au chargement de la classe |
| \`getInstance()\` \`synchronized\` | Oui | Oui | Coût de synchronisation à chaque appel |
| *Double-checked locking* + \`volatile\` | Oui | Oui | \`volatile\` **indispensable** (réordonnancement) |
| *Holder* (classe interne statique) | Oui | Oui | Chargement paresseux garanti par la JVM |
| \`enum\` à une constante | Oui | Oui | Résiste à la sérialisation et à la réflexion |

\`\`\`java
// Double-checked locking : volatile obligatoire
public final class Config {
    private static volatile Config instance;
    private Config() { }
    public static Config getInstance() {
        if (instance == null) {
            synchronized (Config.class) {
                if (instance == null) instance = new Config();
            }
        }
        return instance;
    }
}

// Bill Pugh : Holder n'est chargé qu'au premier getInstance()
public final class Registre {
    private Registre() { }
    private static class Holder { static final Registre INSTANCE = new Registre(); }
    public static Registre getInstance() { return Holder.INSTANCE; }
}

// Enum : la forme la plus robuste (sérialisation, réflexion)
public enum Configuration { INSTANCE; }
\`\`\`

**Critiques.** État **global** mutable, dépendances cachées, tests interdépendants, soucis de *classloaders* et de sérialisation. En entreprise, préférez un **bean singleton du conteneur** (Spring) injecté par constructeur : même unicité, mais testable.

## Factory Method et Abstract Factory

**Factory Method** définit une méthode de création, les sous-classes décidant de la classe concrète. **Abstract Factory** crée une **famille** d’objets cohérents (boutons + cases à cocher pour un thème graphique).

\`\`\`java
interface Notification { void envoyer(String message); }

abstract class NotificationFactory {
    abstract Notification creer();          // Factory Method
    void notifier(String msg) { creer().envoyer(msg); }
}

class EmailFactory extends NotificationFactory {
    Notification creer() { return new EmailNotification(); }
}
\`\`\`

À l’inverse d’une **Simple Factory** (une classe utilitaire avec un \`switch\`, non extensible sans modification), la Factory Method laisse l’**héritage** choisir le produit, et l’**Abstract Factory** regroupe plusieurs méthodes de création pour une **famille** cohérente (boutons + cases à cocher d’un thème).

## Builder — construire étape par étape

Le Builder construit un objet **immuable** étape par étape via une API **fluent** (chaque méthode renvoie \`this\`) au lieu d’un constructeur télescopique (\`new Pizza(30, true, false, true, "XL")\`). Le \`build()\` final valide les invariants. Un **director** optionnel encapsule des séquences standard ; Lombok (\`@Builder\`) ou un \`record\` avec \`Builder\` imbriqué réduisent le code.

## Prototype — cloner plutôt que recréer

**Intention.** Créer de nouveaux objets en **copiant** un prototype existant, utile quand l’initialisation est coûteuse ou dépend de la configuration courante.

\`\`\`java
class Document implements Cloneable {
    private String titre;
    private List<String> pages = new ArrayList<>();

    @Override
    public Document clone() {
        try {
            Document copie = (Document) super.clone();      // copie superficielle
            copie.pages = new ArrayList<>(this.pages);       // copie profonde
            return copie;
        } catch (CloneNotSupportedException e) {
            throw new AssertionError(e);
        }
    }
}
\`\`\`

\`\`\`diagram
Copie SUPERFICIELLE              Copie PROFONDE
┌─────────┐   pages   ┌──────┐   ┌─────────┐   pages   ┌──────┐
│ Copie   │──────────►│Liste │   │ Copie   │──────────►│Liste │
└─────────┘           └──────┘   └─────────┘           └──────┘
         ▲ partagée                      (nouvelle liste)
┌─────────┐           ┌──────┐
│ Original│──────────►│Liste │
└─────────┘           └──────┘
\`\`\`

En pratique, un **constructeur de copie** (\`new Document(autre)\`) est souvent préférable à \`clone()\` : pas de \`Cloneable\`, pas de cast, pas de champs \`final\` contournés.

:::exam À retenir
- Singleton : **constructeur privé** + instance unique ; l’\`enum\` est la variante la plus sûre.
- \`volatile\` est obligatoire dans le *double-checked locking*.
- Factory : le \`new\` est **centralisé** ; le client dépend d’une interface.
- Builder : \`build()\` valide les invariants ; les méthodes renvoient \`this\`.
- Prototype : \`clone()\` est **superficiel** par défaut ; attention aux références partagées.
:::

:::piege Singleton et tests
Un Singleton statique garde son état entre deux tests : ils deviennent **interdépendants**. Un constructeur privé n’empêche pas la réflexion (\`setAccessible(true)\`) ; seul l’\`enum\` résiste réellement.
:::`,
      examples: [
        {
          id: 'ch10-creation-singleton-builder',
          title: 'Singleton (enum et holder) et Builder fluent validé',
          code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    enum Configuration {
        INSTANCE;

        private final String environnement = "production";
        private final int version = 17;

        String resume() { return environnement + " v" + version; }
    }

    static class Registre {
        private static class Holder {
            static final Registre INSTANCE = new Registre();
        }

        private int compteur = 0;

        private Registre() { }

        static Registre getInstance() { return Holder.INSTANCE; }

        int prochain() { return ++compteur; }
    }

    static final class Utilisateur {
        private final String nom;
        private final String email;
        private final boolean admin;
        private final List<String> roles;

        private Utilisateur(Builder b) {
            this.nom = b.nom;
            this.email = b.email;
            this.admin = b.admin;
            this.roles = List.copyOf(b.roles);
        }

        @Override public String toString() {
            return nom + " <" + email + "> admin=" + admin + " roles=" + roles;
        }

        static final class Builder {
            private final String nom;
            private String email = "non renseigné";
            private boolean admin = false;
            private final List<String> roles = new ArrayList<>();

            Builder(String nom) { this.nom = nom; }

            Builder email(String email) { this.email = email; return this; }
            Builder admin() { this.admin = true; return this; }
            Builder role(String role) { this.roles.add(role); return this; }

            Utilisateur build() {
                if (nom == null || nom.isBlank()) {
                    throw new IllegalStateException("le nom est obligatoire");
                }
                return new Utilisateur(this);
            }
        }
    }

    public static void main(String[] args) {
        Configuration c1 = Configuration.INSTANCE;
        Configuration c2 = Configuration.INSTANCE;
        System.out.println("Configuration : " + c1.resume());
        System.out.println("Enum singleton identique : " + (c1 == c2));

        Registre r1 = Registre.getInstance();
        Registre r2 = Registre.getInstance();
        System.out.println("Holder singleton identique : " + (r1 == r2));
        System.out.println("Séquences : " + r1.prochain() + ", " + r2.prochain() + ", " + r1.prochain());

        Utilisateur u1 = new Utilisateur.Builder("Amina")
                .email("amina@academy.ma")
                .admin()
                .role("ADMIN")
                .role("FORMATEUR")
                .build();
        Utilisateur u2 = new Utilisateur.Builder("Omar")
                .role("ETUDIANT")
                .build();
        System.out.println(u1);
        System.out.println(u2);

        try {
            new Utilisateur.Builder("   ").build();
        } catch (IllegalStateException e) {
            System.out.println("Validation : " + e.getMessage());
        }
    }
}
`,
          expected: `Configuration : production v17
Enum singleton identique : true
Holder singleton identique : true
Séquences : 1, 2, 3
Amina <amina@academy.ma> admin=true roles=[ADMIN, FORMATEUR]
Omar <non renseigné> admin=false roles=[ETUDIANT]
Validation : le nom est obligatoire
`,
          note: 'L’`enum` garantit une instance unique même face à la réflexion ou à la sérialisation ; le holder Bill Pugh retarde la création jusqu’au premier appel. Le Builder impose un ordre de construction lisible et vérifie l’invariant dans `build()`.'
        },
        {
          id: 'ch10-creation-factory',
          title: 'Factory : choisir la notification concrète par son type',
          code: `public class Main {
    interface Notification {
        String canal();
        String envoyer(String destinataire, String message);
    }

    static class NotificationEmail implements Notification {
        public String canal() { return "EMAIL"; }
        public String envoyer(String d, String m) { return canal() + " -> " + d + " : " + m; }
    }

    static class NotificationSms implements Notification {
        public String canal() { return "SMS"; }
        public String envoyer(String d, String m) { return canal() + " -> " + d + " : " + m; }
    }

    static class NotificationPush implements Notification {
        public String canal() { return "PUSH"; }
        public String envoyer(String d, String m) { return canal() + " -> " + d + " : " + m; }
    }

    enum TypeNotification { EMAIL, SMS, PUSH }

    static class NotificationFactory {
        private NotificationFactory() { }

        static Notification creer(TypeNotification type) {
            switch (type) {
                case EMAIL: return new NotificationEmail();
                case SMS: return new NotificationSms();
                case PUSH: return new NotificationPush();
                default: throw new IllegalArgumentException("Type inconnu : " + type);
            }
        }
    }

    public static void main(String[] args) {
        TypeNotification[] types = {TypeNotification.EMAIL, TypeNotification.SMS, TypeNotification.PUSH};
        for (TypeNotification type : types) {
            Notification n = NotificationFactory.creer(type);
            System.out.println(n.envoyer("amina@academy.ma", "Résultat disponible"));
            System.out.println("  classe réelle : " + n.getClass().getSimpleName());
        }
        System.out.println("Total de canaux : " + TypeNotification.values().length);
    }
}
`,
          expected: `EMAIL -> amina@academy.ma : Résultat disponible
  classe réelle : NotificationEmail
SMS -> amina@academy.ma : Résultat disponible
  classe réelle : NotificationSms
PUSH -> amina@academy.ma : Résultat disponible
  classe réelle : NotificationPush
Total de canaux : 3
`,
          note: 'Le client ne fait plus de `new` : il demande un `TypeNotification` à la fabrique et manipule l’interface `Notification`. Ajouter un canal consiste à créer une classe et à compléter le `switch` de la fabrique, seul point de couplage.'
        }
      ]
    },
    {
      id: 'ch10-structure',
      title: 'Patrons de structure : Adapter, Decorator, Facade (et Proxy, Composite)',
      content: `## Vue d’ensemble

Les patrons **structurels** répondent à une question : comment **assembler** des objets et des classes pour obtenir des structures plus grandes, sans figer le code ?

| Patron | Intention en une phrase |
|---|---|
| **Adapter** | Convertir l’interface d’une classe en une autre attendue par le client |
| **Decorator** | Ajouter des responsabilités **dynamiquement** en enveloppant un objet |
| **Facade** | Offrir une interface simple au-dessus d’un sous-système complexe |
| **Proxy** | Contrôler l’accès à un objet (lazy, sécurité, distant) |
| **Composite** | Traiter un ensemble d’objets comme un objet unique (arbre) |

## Adapter — brancher l’incompatible

**Intention.** Faire collaborer deux interfaces incompatibles sans modifier ni le client ni la classe existante : le client appelle \`Paiement.payer(montant)\`, l’adaptateur traduit en \`ApiBancaireLegacy.debitCompte(devise, centimes)\`.

\`\`\`java
interface Paiement { void payer(double montant); }

class ApiBancaireLegacy {
    void debitCompte(String devise, long centimes) { /* ... */ }
}

class AdaptateurBancaire implements Paiement {   // adapter par objet
    private final ApiBancaireLegacy api;
    AdaptateurBancaire(ApiBancaireLegacy api) { this.api = api; }
    public void payer(double montant) {
        api.debitCompte("MAD", Math.round(montant * 100));
    }
}
\`\`\`

L’**adaptateur par objet** (composition) est privilégié en Java ; l’adaptateur par classe (héritage multiple) est impossible entre deux classes.

## Decorator — empiler des comportements

**Intention.** Ajouter des responsabilités à un objet **à l’exécution**, en respectant son interface. Le décorateur **est un** composant (même interface) et **a un** composant (référence vers l’objet décoré).

\`\`\`diagram
Boisson ◄── Cafe
   ▲
   └── SupplementDecorator (abstract, contient une Boisson)
          ├── Lait
          ├── Chocolat
          └── Chantilly

new Chocolat(new Lait(new Cafe()))  →  prix = 12 + 3 + 5
\`\`\`

\`\`\`java
abstract class Supplement implements Boisson {
    protected final Boisson base;
    Supplement(Boisson base) { this.base = base; }
}

class Lait extends Supplement {
    Lait(Boisson base) { super(base); }
    public String description() { return base.description() + " + lait"; }
    public double prix() { return base.prix() + 3.0; }
}
\`\`\`

Exemple réel du JDK : \`new BufferedReader(new FileReader(...))\` empile des responsabilités (tampon, lecture de lignes) sur un flux de base.

## Facade — simplifier sans interdire

**Intention.** Fournir une **interface unifiée et de haut niveau** à un ensemble de classes d’un sous-système. La façade **ne supprime pas** l’accès direct ; elle offre un chemin simple pour les cas courants : une façade \`MaisonTheatre.regarderFilm()\` orchestre ampli, lecteur, lumières et écran en un appel.

Une façade est souvent un **service applicatif** : \`CommandeService.passerCommande()\` orchestre stock, paiement et livraison sans exposer leurs détails.

## Proxy — contrôler l’accès

**Intention.** Un substitut qui possède la même interface que l’objet réel et intercepte les appels.

| Type de proxy | Rôle | Exemple |
|---|---|---|
| **Virtuel** | Chargement paresseux d’un objet coûteux | Image haute résolution chargée au premier affichage |
| **Protection** | Vérifier les droits avant délégation | Contrôle d’accès par rôle |
| **Distant** | Représenter un objet dans une autre JVM | RMI, client REST généré |
| **Intelligent** | Journalisation, cache, transaction | **Spring AOP** |

Spring AOP crée des proxys (JDK dynamiques ou CGLIB) autour de vos beans pour appliquer \`@Transactional\`, \`@Cacheable\` ou la sécurité. Attention : un appel **interne** à la classe contourne le proxy.

## Composite — l’arbre transparent

**Intention.** Composer des objets en **arborescence** et manipuler un nœud unique comme un groupe : \`Groupe\` implémente \`ElementFacture\` et somme les \`total()\` de ses enfants, \`Ligne\` étant une feuille.

## Bridge et Flyweight (à citer)

- **Bridge** : sépare une **abstraction** de son **implémentation** pour les faire varier indépendamment (télécommande ↔ appareil).
- **Flyweight** : partage les données **intrinsèques** immuables entre de nombreux objets (caractères, tuiles) pour économiser la mémoire.

## Comparatif

| Critère | Adapter | Decorator | Facade | Proxy |
|---|---|---|---|---|
| But | Compatibilité | Ajout de comportement | Simplification | Contrôle d’accès |
| Interface | Différente de l’adapté | **Identique** au composant | Nouvelle, plus simple | **Identique** au sujet |
| Objets enveloppés | 1 | 1 (chaîne possible) | Plusieurs | 1 |
| Modifie le client ? | Non | Non | Oui (utilise la façade) | Non |
| Exemple Java | \`InputStreamReader\` | \`BufferedReader\` | \`CommandeService\` | Spring AOP |

:::exam À retenir
- **Adapter** = traduire une interface ; **Decorator** = enrichir ; **Facade** = simplifier ; **Proxy** = contrôler.
- Decorator et Proxy partagent l’interface du sujet ; la différence est l’**intention**.
- Un Decorator **ne modifie pas** l’objet décoré : il l’enveloppe.
- Facade ≠ singleton : rien n’empêche d’en créer plusieurs.
- Spring AOP, JPA (chargement paresseux) et RMI reposent sur des proxys.
:::

:::piege Ordre des décorateurs
L’ordre compte : \`new Lait(new Chocolat(cafe))\` et \`new Chocolat(new Lait(cafe))\` donnent le même prix mais une **description** différente. Pour des décorateurs avec effets (compression puis chiffrement), l’ordre change le résultat.
:::`,
      examples: [
        {
          id: 'ch10-structure-decorator-facade',
          title: 'Chaîne de décorateurs de prix et façade de home-theater',
          code: `import java.util.Locale;

public class Main {
    interface Boisson {
        String description();
        double prix();
    }

    static class Cafe implements Boisson {
        public String description() { return "Café"; }
        public double prix() { return 12.0; }
    }

    static abstract class Supplement implements Boisson {
        protected final Boisson base;
        Supplement(Boisson base) { this.base = base; }
        public abstract String description();
        public abstract double prix();
    }

    static class Lait extends Supplement {
        Lait(Boisson base) { super(base); }
        public String description() { return base.description() + " + lait"; }
        public double prix() { return base.prix() + 3.0; }
    }

    static class Chocolat extends Supplement {
        Chocolat(Boisson base) { super(base); }
        public String description() { return base.description() + " + chocolat"; }
        public double prix() { return base.prix() + 5.0; }
    }

    static class Chantilly extends Supplement {
        Chantilly(Boisson base) { super(base); }
        public String description() { return base.description() + " + chantilly"; }
        public double prix() { return base.prix() + 4.0; }
    }

    static class Amplificateur {
        void allumer() { System.out.println("  Ampli : ON"); }
        void reglerVolume(int volume) { System.out.println("  Ampli : volume " + volume); }
        void eteindre() { System.out.println("  Ampli : OFF"); }
    }

    static class Lecteur {
        void demarrer(String film) { System.out.println("  Lecteur : lecture de « " + film + " »"); }
        void arreter() { System.out.println("  Lecteur : STOP"); }
    }

    static class Lumieres {
        void tamiser(int pourcentage) { System.out.println("  Lumières : " + pourcentage + "%"); }
    }

    static class Ecran {
        void baisser() { System.out.println("  Écran : baissé"); }
        void remonter() { System.out.println("  Écran : remonté"); }
    }

    static class MaisonTheatre {
        private final Amplificateur ampli = new Amplificateur();
        private final Lecteur lecteur = new Lecteur();
        private final Lumieres lumieres = new Lumieres();
        private final Ecran ecran = new Ecran();

        void regarderFilm(String film) {
            System.out.println("Séance : " + film);
            lumieres.tamiser(20);
            ecran.baisser();
            ampli.allumer();
            ampli.reglerVolume(25);
            lecteur.demarrer(film);
        }

        void terminer() {
            lecteur.arreter();
            ampli.eteindre();
            ecran.remonter();
            lumieres.tamiser(100);
            System.out.println("Séance terminée");
        }
    }

    static String dh(double v) {
        return String.format(Locale.ROOT, "%.2f DH", v);
    }

    public static void main(String[] args) {
        Boisson simple = new Cafe();
        Boisson complet = new Chocolat(new Lait(new Chantilly(new Cafe())));
        Boisson autre = new Lait(new Lait(new Cafe()));

        System.out.println(simple.description() + " = " + dh(simple.prix()));
        System.out.println(complet.description() + " = " + dh(complet.prix()));
        System.out.println(autre.description() + " = " + dh(autre.prix()));

        MaisonTheatre maison = new MaisonTheatre();
        maison.regarderFilm("Inception");
        maison.terminer();
    }
}
`,
          expected: `Café = 12.00 DH
Café + chantilly + lait + chocolat = 24.00 DH
Café + lait + lait = 18.00 DH
Séance : Inception
  Lumières : 20%
  Écran : baissé
  Ampli : ON
  Ampli : volume 25
  Lecteur : lecture de « Inception »
  Lecteur : STOP
  Ampli : OFF
  Écran : remonté
  Lumières : 100%
Séance terminée
`,
          note: 'Chaque décorateur possède la même interface que `Cafe` et délègue à l’objet enveloppé : on peut empiler les suppléments dans n’importe quel ordre sans toucher aux classes existantes. La façade `MaisonTheatre` orchestre quatre sous-systèmes en deux appels seulement.'
        }
      ]
    },
    {
      id: 'ch10-comportement',
      title: 'Patrons de comportement : Strategy, Observer et Template Method',
      content: `## Strategy — des algorithmes interchangeables

**Intention.** Définir une **famille d’algorithmes**, les encapsuler derrière une interface et les rendre **interchangeables** à l’exécution.

**Quand l’utiliser.** Remplacer un \`switch\` ou une chaîne de \`if\` qui choisit un calcul (frais, tri, compression, tarification) et permettre l’ajout d’une variante sans modifier le contexte.

\`\`\`diagram
Contexte (Panier) ──► « interface » StrategiePaiement
                        ▲          ▲            ▲
                   CarteBancaire  Virement  PortefeuilleMobile
\`\`\`

\`\`\`java
interface StrategiePaiement { double frais(double montant); }

class Panier {
    private StrategiePaiement strategie;          // composition, pas héritage
    void choisir(StrategiePaiement s) { this.strategie = s; }
    double total(double montant) { return montant + strategie.frais(montant); }
}
\`\`\`

En Java moderne, une stratégie peut être une **lambda** (\`Function<Double, Double>\`) ou une méthode passée en référence ; l’interface nommée reste préférable dès qu’il y a plusieurs méthodes ou un contrat métier.

## Observer — notifier sans connaître

**Intention.** Établir une dépendance **un-à-plusieurs** : quand le sujet change d’état, tous ses observateurs sont notifiés, sans que le sujet connaisse leurs classes concrètes.

\`\`\`diagram
        ┌──────────┐  notifier()  ┌──────────────┐
        │  Sujet   │─────────────►│ Observateur  │ (interface)
        │ (Bourse) │              └──────▲───────┘
        └────┬─────┘                     │
             │ abonner/desabonner   ┌─────┴──────┐
             └─────────────────────►│ AlerteEmail│
                                    │ Journal    │
                                    └────────────┘
\`\`\`

- **Push** : le sujet envoie les données dans la notification (simple, couplage aux données).
- **Pull** : l’observateur interroge le sujet (plus souple, risque d’appels multiples).
- En Java : \`PropertyChangeListener\`, JavaFX (\`ObservableList\`, \`addListener\`), les *event buses* et Spring (\`ApplicationEventPublisher\`).
- \`java.util.Observer\` est **déprécié** depuis Java 9 : implémentez votre propre interface.

**Pièges.** Désabonner les observateurs pour éviter les **fuites mémoire**, notifier sur une copie de la liste (éviter \`ConcurrentModificationException\`), et se méfier de l’ordre de notification.

## Template Method — le squelette dans la mère

**Intention.** Définir le **squelette** d’un algorithme dans une méthode (souvent \`final\`) et laisser les sous-classes redéfinir certaines **étapes** sans changer la structure.

\`\`\`java
abstract class GenerateurRapport {
    final void generer() {           // squelette non redéfinissable
        entete();
        corps();
        pied();                      // hook optionnel
    }
    protected abstract void entete();
    protected abstract void corps();
    protected void pied() { }        // hook : comportement par défaut
}
\`\`\`

C’est le **principe d’Hollywood** : « ne nous appelez pas, nous vous appellerons ». La classe mère contrôle le déroulement, les filles fournissent les détails. À ne pas confondre avec Strategy : ici la variation passe par l’**héritage**, là par la **composition**.

## Autres patrons de comportement (à citer)

| Patron | Idée |
|---|---|
| **Command** | Encapsuler une action dans un objet (undo, file de tâches, macros) |
| **State** | Changer le comportement selon un état interne, sans \`switch\` géant |
| **Chain of Responsibility** | Faire circuler une requête dans une chaîne de handlers (filtres, validation) |
| **Iterator** | Parcourir une collection sans exposer sa structure interne |
| **Mediator** | Centraliser les communications entre objets (bus, contrôleur d’UI) |

## Comparatif

| Critère | Strategy | State | Template Method | Command |
|---|---|---|---|---|
| Variation | Algorithmes | États | Étapes d’un algorithme | Actions |
| Mécanisme | Composition | Composition | **Héritage** | Objet |
| Interface | Une famille d’algorithmes | Transitions d’état | Squelette + hooks | \`execute()\` |
| Examen | Remplacer un \`switch\` | Machine à états | Squelette figé | Undo / file |

:::exam À retenir
- **Strategy** : même contrat, algorithmes interchangeables, injectés par constructeur ou setter.
- **Observer** : sujet → liste d’observateurs ; couplage faible ; penser à se désabonner.
- **Template Method** : méthode \`final\` qui appelle des méthodes abstraites ou des hooks.
- Strategy et State ont la même structure ; l’**intention** diffère (choix vs transition).
- \`java.util.Observer\` est déprécié : préférer une interface maison ou les listeners JavaFX.
:::

:::piege Strategy vs if/else
Remplacer un \`if/else\` par Strategy n’a de sens que si les variantes **évoluent indépendamment**. Pour deux cas stables, un \`if\` clair reste plus lisible (KISS).
:::

:::astuce Testabilité
Une Strategy se teste isolément ; un Observer se teste avec un observateur factice qui enregistre les notifications ; un Template Method se teste via une sous-classe de test. Trois façons d’éviter les dépendances réelles.
:::`,
      examples: [
        {
          id: 'ch10-comportement-strategy-observer-template',
          title: 'Strategy de paiement, Observer boursier et Template Method de rapport',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class Main {
    interface StrategiePaiement {
        String nom();
        double frais(double montant);
    }

    static class CarteBancaire implements StrategiePaiement {
        public String nom() { return "Carte bancaire"; }
        public double frais(double m) { return m * 0.015; }
    }

    static class Virement implements StrategiePaiement {
        public String nom() { return "Virement"; }
        public double frais(double m) { return 2.0; }
    }

    static class PortefeuilleMobile implements StrategiePaiement {
        public String nom() { return "Portefeuille mobile"; }
        public double frais(double m) { return m * 0.01 + 1.0; }
    }

    static class Panier {
        private final double montant;
        private StrategiePaiement strategie;

        Panier(double montant) { this.montant = montant; }

        void choisir(StrategiePaiement strategie) { this.strategie = strategie; }

        void payer() {
            double frais = strategie.frais(montant);
            System.out.println(String.format(Locale.ROOT,
                    "Panier %.2f DH — %s : frais %.2f DH, total %.2f DH",
                    montant, strategie.nom(), frais, montant + frais));
        }
    }

    interface Observateur {
        void notifier(String action, double prix);
    }

    static class Bourse {
        private final Map<String, Double> prix = new LinkedHashMap<>();
        private final List<Observateur> observateurs = new ArrayList<>();

        void abonner(Observateur o) { observateurs.add(o); }

        void enregistrer(String action, double nouveauPrix) {
            prix.put(action, nouveauPrix);
            for (Observateur o : observateurs) {
                o.notifier(action, nouveauPrix);
            }
        }
    }

    static class AlerteEmail implements Observateur {
        private final double seuil;
        AlerteEmail(double seuil) { this.seuil = seuil; }
        public void notifier(String action, double prix) {
            if (prix < seuil) {
                System.out.println("  ALERTE EMAIL : " + action + " sous " + seuil + " DH (" + prix + " DH)");
            }
        }
    }

    static class JournalBoursier implements Observateur {
        public void notifier(String action, double prix) {
            System.out.println("  JOURNAL : " + action + " = " + prix + " DH");
        }
    }

    abstract static class GenerateurRapport {
        final void generer() {
            System.out.println("=== " + titre() + " ===");
            for (String ligne : lignes()) {
                System.out.println(ligne);
            }
            System.out.println(pied());
        }

        protected abstract String titre();
        protected abstract List<String> lignes();

        protected String pied() { return "--- fin du rapport ---"; }
    }

    static class RapportVentes extends GenerateurRapport {
        protected String titre() { return "Ventes du jour"; }
        protected List<String> lignes() { return List.of("Livre : 120 DH", "Formation : 900 DH"); }
    }

    static class RapportStock extends GenerateurRapport {
        protected String titre() { return "Stock critique"; }
        protected List<String> lignes() { return List.of("Clavier : 3 unités", "Écran : 1 unité"); }
        protected String pied() { return "--- à réapprovisionner ---"; }
    }

    public static void main(String[] args) {
        Panier panier = new Panier(250);
        panier.choisir(new CarteBancaire());
        panier.payer();
        panier.choisir(new PortefeuilleMobile());
        panier.payer();

        Bourse bourse = new Bourse();
        bourse.abonner(new JournalBoursier());
        bourse.abonner(new AlerteEmail(150));
        bourse.enregistrer("ACME", 180);
        bourse.enregistrer("ACME", 140);

        new RapportVentes().generer();
        new RapportStock().generer();
    }
}
`,
          expected: `Panier 250.00 DH — Carte bancaire : frais 3.75 DH, total 253.75 DH
Panier 250.00 DH — Portefeuille mobile : frais 3.50 DH, total 253.50 DH
  JOURNAL : ACME = 180.0 DH
  JOURNAL : ACME = 140.0 DH
  ALERTE EMAIL : ACME sous 150.0 DH (140.0 DH)
=== Ventes du jour ===
Livre : 120 DH
Formation : 900 DH
--- fin du rapport ---
=== Stock critique ===
Clavier : 3 unités
Écran : 1 unité
--- à réapprovisionner ---
`,
          note: 'Le panier change de stratégie sans changer de classe. La bourse notifie ses observateurs dans l’ordre d’abonnement, et `LinkedHashMap` évite tout ordre non déterministe. `generer()` est `final` : le squelette est figé, seules les étapes varient.'
        }
      ]
    },
    {
      id: 'ch10-architecture',
      title: 'Architecture en couches : MVC, Service, Repository et injection de dépendances',
      content: `## Pourquoi découper en couches ?

Une application mélange vite l’**interface** (HTTP, console), les **règles métier** et la **persistance**. L’architecture en couches isole ces responsabilités pour que chacune change sans contaminer les autres.

\`\`\`diagram
┌──────────────────────────────────────────────┐
│ Présentation / Controller (web, CLI, REST)   │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ Service / Métier (règles, transactions)      │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ Repository / DAO (accès aux données)         │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ Base de données / système externe            │
└──────────────────────────────────────────────┘
        Modèle du domaine : traverse les couches
\`\`\`

## Rôle de chaque couche

| Couche | Responsabilité | Ne doit pas |
|---|---|---|
| **Présentation / Controller** | Recevoir la requête, valider le format, formater la réponse | Contenir des règles métier ou du SQL |
| **Service / Métier** | Orchestrer les cas d’usage, appliquer les invariants, gérer les transactions | Connaître HTTP ou le schéma SQL |
| **Repository / DAO** | Traduire les objets en requêtes et inversement | Décider des règles métier |
| **Domaine** | Entités, value objects, invariants | Dépendre de Spring ou de la base |

**Règle de dépendance** : les dépendances pointent **vers l’intérieur** (présentation → service → domaine). Le domaine ne connaît **personne**. Le repository est une **interface** définie côté métier et implémentée côté infrastructure : c’est l’inversion de dépendance appliquée à la persistance.

## MVC revisité

Le **MVC** organise la **présentation** : le *Model* porte les données, la *View* les affiche, le *Controller* traduit les actions. Dans une application web, le controller est souvent un \`@RestController\` ; la vue est du JSON. MVC n’est pas une architecture complète : il vit **au-dessus** de la couche service, qui reçoit la requête, applique les règles, interroge le repository puis renvoie un DTO.

## DTO, entité et modèle de domaine

| Objet | Rôle | Exemple |
|---|---|---|
| **Entité JPA** | Représentation persistée, mappée à une table | \`EtudiantEntity\` |
| **Domaine** | Objet métier riche, invariants | \`Etudiant\` (record) |
| **DTO** | Contrat d’échange avec l’extérieur | \`EtudiantDto\` |

Ne jamais exposer une entité JPA telle quelle dans une API : couplage au schéma, fuite de champs sensibles, problèmes de *lazy loading*. Un **mapper** convertit entre les trois.

## Injection de dépendances

\`\`\`java
class EtudiantService {
    private final EtudiantRepository repository;      // abstraction
    EtudiantService(EtudiantRepository repository) {   // injection par constructeur
        this.repository = repository;
    }
}
\`\`\`

- **Constructeur** (recommandé) : champs \`final\`, objet toujours valide, testable sans conteneur.
- **Setter** : pour une dépendance optionnelle ou remplaçable.
- **Champ** : à éviter (réflexion, champs non finaux, tests difficiles).
- **Conteneur IoC** (Spring, CDI, Guice) : instancie, câble et gère le cycle de vie. Un \`main\` qui fait le câblage à la main est déjà un conteneur minimal.

## Hexagonal et Clean Architecture

Les architectures **ports/adaptateurs** (hexagonale) et **Clean** poussent la règle plus loin : le domaine est au centre, les adaptateurs (REST, JPA, Kafka) sont des **périphériques** remplaçables.

\`\`\`diagram
        ┌───────────────┐
        │   Domaine     │  (aucune dépendance technique)
        └──────┬────────┘
     ports (interfaces) │
   ┌──────────┴───────────┐
   ▼                      ▼
Adaptateur REST      Adaptateur JPA
   │                      │
 Client HTTP            Base de données
\`\`\`

## Anti-patrons

| Anti-patron | Symptôme | Remède |
|---|---|---|
| **Fat Controller** | 300 lignes de règles dans le controller | Déplacer vers le service |
| **Anemic Domain** | Entités sans logique, services qui font tout | Enrichir le domaine |
| **SQL dans le controller** | \`DriverManager\` dans une méthode REST | Repository dédié |
| **God Class** | Une classe connaît tout le système | Découper par responsabilité (SRP) |
| **Dépendance cyclique** | Service A → B → A | Extraire une interface ou un événement |

:::exam À retenir
- Sens des dépendances : **Présentation → Service → Repository → BD** ; le domaine ne dépend de rien.
- Controller = adaptation, Service = règles et transactions, Repository = persistance.
- Repository est une **interface** du métier ; l’implémentation (JPA, mémoire) est un détail.
- DTO ≠ entité ≠ domaine : mapper aux frontières.
- Injection par **constructeur** = testabilité et immuabilité.
:::

:::piege Entité exposée
Renvoyer directement une entité JPA dans un \`@RestController\` déclenche parfois \`LazyInitializationException\` et expose des relations internes. Utilisez un DTO et un mapper.
:::

:::astuce Test du service
Si \`EtudiantService\` se teste avec un \`InMemoryEtudiantRepository\` sans Spring ni base, l’architecture est saine. Sinon, la logique métier est probablement trop couplée à l’infrastructure.
:::`,
      examples: [
        {
          id: 'ch10-architecture-couches',
          title: 'Application console en couches : domaine, repository, service, controller',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

public class Main {
    record Etudiant(long id, String nom, double note) {
        Etudiant {
            if (note < 0 || note > 20) {
                throw new IllegalArgumentException("note hors barème : " + note);
            }
        }

        String mention() {
            if (note >= 16) return "Très bien";
            if (note >= 14) return "Bien";
            if (note >= 12) return "Assez bien";
            if (note >= 10) return "Passable";
            return "Ajourné";
        }
    }

    interface EtudiantRepository {
        Optional<Etudiant> parId(long id);
        List<Etudiant> tous();
        void sauvegarder(Etudiant etudiant);
    }

    static class InMemoryEtudiantRepository implements EtudiantRepository {
        private final Map<Long, Etudiant> donnees = new LinkedHashMap<>();

        public Optional<Etudiant> parId(long id) { return Optional.ofNullable(donnees.get(id)); }
        public List<Etudiant> tous() { return new ArrayList<>(donnees.values()); }
        public void sauvegarder(Etudiant etudiant) { donnees.put(etudiant.id(), etudiant); }
    }

    static class EtudiantService {
        private final EtudiantRepository repository;

        EtudiantService(EtudiantRepository repository) { this.repository = repository; }

        Etudiant inscrire(long id, String nom, double note) {
            if (nom == null || nom.isBlank()) {
                throw new IllegalArgumentException("nom obligatoire");
            }
            if (repository.parId(id).isPresent()) {
                throw new IllegalStateException("identifiant déjà utilisé : " + id);
            }
            Etudiant etudiant = new Etudiant(id, nom.trim(), note);
            repository.sauvegarder(etudiant);
            return etudiant;
        }

        List<Etudiant> lister() { return repository.tous(); }

        double moyenne() {
            List<Etudiant> liste = repository.tous();
            if (liste.isEmpty()) return 0;
            double somme = 0;
            for (Etudiant e : liste) somme += e.note();
            return somme / liste.size();
        }

        long admis() {
            return repository.tous().stream().filter(e -> e.note() >= 10).count();
        }
    }

    static class EtudiantController {
        private final EtudiantService service;

        EtudiantController(EtudiantService service) { this.service = service; }

        void afficherRapport() {
            System.out.println("ID | NOM      | NOTE  | MENTION");
            for (Etudiant e : service.lister()) {
                System.out.println(String.format(Locale.ROOT, "%2d | %-8s | %5.2f | %s",
                        e.id(), e.nom(), e.note(), e.mention()));
            }
        }
    }

    public static void main(String[] args) {
        EtudiantRepository repository = new InMemoryEtudiantRepository();
        EtudiantService service = new EtudiantService(repository);
        EtudiantController controller = new EtudiantController(service);

        service.inscrire(1, "Amina", 17.5);
        service.inscrire(2, "Omar", 12.25);
        service.inscrire(3, "Salma", 8.0);
        service.inscrire(4, "Yassine", 14.0);

        controller.afficherRapport();
        System.out.println(String.format(Locale.ROOT, "Moyenne : %.2f", service.moyenne()));
        System.out.println("Admis : " + service.admis() + " / " + repository.tous().size());

        try {
            service.inscrire(2, "Doublon", 10);
        } catch (IllegalStateException e) {
            System.out.println("Erreur métier : " + e.getMessage());
        }

        try {
            new Etudiant(5, "Test", 25);
        } catch (IllegalArgumentException e) {
            System.out.println("Validation : " + e.getMessage());
        }
    }
}
`,
          expected: `ID | NOM      | NOTE  | MENTION
 1 | Amina    | 17.50 | Très bien
 2 | Omar     | 12.25 | Assez bien
 3 | Salma    |  8.00 | Ajourné
 4 | Yassine  | 14.00 | Bien
Moyenne : 12.94
Admis : 3 / 4
Erreur métier : identifiant déjà utilisé : 2
Validation : note hors barème : 25.0
`,
          note: 'Le `record` porte les invariants du domaine ; le service dépend de l’interface `EtudiantRepository`, pas de l’implémentation mémoire. Le controller ne fait que formater : aucune règle métier, aucun accès aux données. Le câblage se fait dans `main`, à la main.'
        }
      ]
    },
    {
      id: 'ch10-spring',
      title: 'Spring Boot et injection de dépendances en entreprise',
      content: `## Spring Framework et le conteneur IoC

Créé par Rod Johnson (2003) pour simplifier J2EE, **Spring** repose sur un **conteneur d’inversion de contrôle** : au lieu que vos classes créent leurs dépendances, le conteneur les instancie, les câble et gère leur cycle de vie. **Spring Boot** (2014) ajoute la configuration automatique et un serveur embarqué.

| Élément | Rôle |
|---|---|
| **Bean** | Objet géré par le conteneur Spring |
| **BeanFactory** | Conteneur minimal (chargement paresseux) |
| **ApplicationContext** | Conteneur complet : événements, i18n, ressources, AOP |
| **Scope** | \`singleton\` (défaut), \`prototype\`, \`request\`, \`session\`, \`application\` |

Le cycle de vie simplifié : instanciation → injection → \`@PostConstruct\` → utilisation → \`@PreDestroy\`.

## Stéréotypes et composants

| Annotation | Couche | Remarque |
|---|---|---|
| \`@Component\` | Générique | Classe détectée par le *component scanning* |
| \`@Service\` | Métier | Variante sémantique de \`@Component\` |
| \`@Repository\` | Persistance | Traduit les exceptions techniques |
| \`@Controller\` | Web MVC | Retourne une vue |
| \`@RestController\` | API REST | \`@Controller\` + \`@ResponseBody\` |
| \`@Configuration\` | Configuration | Déclare des \`@Bean\` |

\`@SpringBootApplication\` combine \`@Configuration\`, \`@EnableAutoConfiguration\` et \`@ComponentScan\` : elle scanne le package de la classe principale et ses sous-packages.

## Injection de dépendances

\`\`\`java
@Service
public class EtudiantService {
    private final EtudiantRepository repository;
    private final NotificationService notification;

    public EtudiantService(EtudiantRepository repository,
                           @Qualifier("notificationSms") NotificationService notification) {
        this.repository = repository;
        this.notification = notification;
    }
}
\`\`\`

- **Constructeur** : recommandé ; depuis Spring 4.3, inutile d’écrire \`@Autowired\` s’il n’y a qu’un constructeur.
- **Champ** (\`@Autowired\` sur l’attribut) : à éviter (réflexion, \`null\` hors conteneur, dépendances cachées).
- \`@Qualifier\` choisit un bean parmi plusieurs ; \`@Primary\` désigne le candidat par défaut.
- \`@Configuration\` + \`@Bean\` pour les classes tierces que vous ne pouvez pas annoter.

\`\`\`java
@Configuration
public class AppConfig {
    @Bean
    public Horloge horloge() { return new HorlogeSysteme(); }

    @Bean
    @Primary
    public NotificationService notificationEmail() { return new NotificationEmail(); }

    @Bean
    public NotificationService notificationSms() { return new NotificationSms(); }
}
\`\`\`

## Spring Boot

| Élément | Rôle |
|---|---|
| \`spring-boot-starter-web\` | MVC + Jackson + Tomcat embarqué |
| \`spring-boot-starter-data-jpa\` | JPA + Hibernate + transactions |
| \`spring-boot-starter-test\` | JUnit 5, AssertJ, Mockito |
| \`spring-boot-starter-actuator\` | Santé, métriques, informations |
| \`application.properties\` / \`.yml\` | Configuration externe |
| **Profils** | \`dev\`, \`test\`, \`prod\` : jeux de configuration |

\`\`\`properties
server.port=8080
spring.datasource.url=jdbc:mysql://localhost:3306/academy
spring.jpa.hibernate.ddl-auto=update
app.nom=Java Academy
\`\`\`

\`\`\`yaml
spring:
  profiles:
    active: dev
server:
  port: 8081
\`\`\`

L’**auto-configuration** crée des beans par défaut selon le classpath (DataSource si un driver est présent, Tomcat si le starter web est présent). Les starters regroupent des dépendances cohérentes.

## Spring Data JPA

\`\`\`java
public interface EtudiantRepository extends JpaRepository<Etudiant, Long> {
    List<Etudiant> findByFiliere(String filiere);          // requête dérivée
    Optional<Etudiant> findByEmail(String email);

    @Query("select e from Etudiant e where e.note >= :seuil order by e.nom")
    List<Etudiant> findAdmis(@Param("seuil") double seuil);
}
\`\`\`

Spring Data génère l’implémentation à l’exécution : pas de DAO à écrire. \`@Transactional\` délimite une transaction ; attention à l’**auto-invocation** qui contourne le proxy.

## Contrôleur REST

\`\`\`java
@RestController
@RequestMapping("/api/etudiants")
public class EtudiantController {
    private final EtudiantService service;

    public EtudiantController(EtudiantService service) { this.service = service; }

    @GetMapping
    public List<EtudiantDto> lister() { return service.lister(); }

    @GetMapping("/{id}")
    public EtudiantDto parId(@PathVariable Long id) { return service.parId(id); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EtudiantDto creer(@RequestBody @Valid EtudiantDto dto) { return service.creer(dto); }
}
\`\`\`

## Écosystème et alternatives

- **Spring Cloud** : configuration distribuée, découverte de services, passerelles, résilience (microservices).
- **Spring Security** : authentification et autorisation.
- **Actuator** : \`/actuator/health\`, \`/actuator/metrics\`, \`/actuator/info\`.

| Critère | Spring Boot | Jakarta EE / CDI |
|---|---|---|
| Déploiement | JAR autonome, Tomcat embarqué | Serveur d’application (WildFly, Payara) |
| Injection | \`@Autowired\` ou constructeur | \`@Inject\` |
| Configuration | Auto-configuration, starters | \`beans.xml\`, annotations |
| Standard | De facto, très répandu | Standard Jakarta EE |

:::exam À retenir
- Spring = **conteneur IoC** : il crée et câble les beans.
- \`@SpringBootApplication\` = configuration + auto-configuration + scan.
- Injection par **constructeur** avec champs \`final\` : bonne pratique.
- \`@Service\`, \`@Repository\`, \`@Controller\`, \`@RestController\` sont des spécialisations de \`@Component\`.
- Spring Data JPA : une interface suffit, les requêtes dérivées sont générées.
:::

:::piege Injection par champ
\`@Autowired private Service service;\` empêche de construire l’objet dans un test sans conteneur, masque les dépendances et complique les cycles. Préférez un constructeur.
:::

:::astuce Vérifier le câblage
En cas de \`NoSuchBeanDefinitionException\`, vérifiez le package scanné, l’annotation du bean et le type attendu. En cas d’ambiguïté, ajoutez \`@Qualifier\` ou \`@Primary\`.
:::`,
      examples: [
        {
          id: 'ch10-spring-mini-di',
          title: 'Mini-conteneur DI par réflexion : annotations, constructeur et singletons',
          code: `import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.Constructor;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.TYPE)
    @interface MonComposant { }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.TYPE)
    @interface MonService { }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.CONSTRUCTOR)
    @interface Injecter { }

    @MonComposant
    static class Horloge {
        String maintenant() { return "09:00"; }
    }

    @MonComposant
    static class DepotMessages {
        private final List<String> messages = new ArrayList<>(List.of("Bienvenue", "Bonjour"));

        List<String> tous() { return messages; }
    }

    @MonService
    static class ServiceAccueil {
        private final DepotMessages depot;
        private final Horloge horloge;

        @Injecter
        ServiceAccueil(DepotMessages depot, Horloge horloge) {
            this.depot = depot;
            this.horloge = horloge;
        }

        String message(String nom) {
            return depot.tous().get(1) + " " + nom + " (" + horloge.maintenant() + ")";
        }
    }

    static class Contexte {
        private final Map<Class<?>, Object> beans = new LinkedHashMap<>();

        void demarrer(Class<?>... classes) throws Exception {
            for (Class<?> classe : classes) {
                resoudre(classe);
            }
        }

        private Object resoudre(Class<?> type) throws Exception {
            Object existant = beans.get(type);
            if (existant != null) {
                return existant;
            }

            Constructor<?> constructeur = null;
            for (Constructor<?> c : type.getDeclaredConstructors()) {
                if (c.isAnnotationPresent(Injecter.class)) {
                    constructeur = c;
                    break;
                }
            }
            if (constructeur == null) {
                constructeur = type.getDeclaredConstructor();
            }

            Class<?>[] parametres = constructeur.getParameterTypes();
            Object[] arguments = new Object[parametres.length];
            for (int i = 0; i < parametres.length; i++) {
                arguments[i] = resoudre(parametres[i]);
            }

            constructeur.setAccessible(true);
            Object bean = constructeur.newInstance(arguments);
            beans.put(type, bean);
            System.out.println("Bean créé : " + type.getSimpleName());
            return bean;
        }

        <T> T obtenir(Class<T> type) {
            return type.cast(beans.get(type));
        }

        int nombre() { return beans.size(); }
    }

    public static void main(String[] args) throws Exception {
        Contexte contexte = new Contexte();
        contexte.demarrer(ServiceAccueil.class);

        ServiceAccueil service = contexte.obtenir(ServiceAccueil.class);
        System.out.println(service.message("Amina"));
        System.out.println(service.message("Omar"));
        System.out.println("Même instance : " + (contexte.obtenir(ServiceAccueil.class) == service));
        System.out.println("Beans gérés : " + contexte.nombre());
    }
}
`,
          expected: `Bean créé : DepotMessages
Bean créé : Horloge
Bean créé : ServiceAccueil
Bonjour Amina (09:00)
Bonjour Omar (09:00)
Même instance : true
Beans gérés : 3
`,
          note: 'Le conteneur résout récursivement les paramètres du constructeur annoté `@Injecter`, mémorise chaque bean dans une `LinkedHashMap` (ordre déterministe) et le réutilise : c’est le scope singleton de Spring, réduit à l’essentiel. Les dépendances sont injectées par constructeur, jamais par champ.'
        }
      ]
    }
  ]
});
