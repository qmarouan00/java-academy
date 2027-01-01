window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch9',
  number: 9,
  title: 'Architecture MVC/DAO',
  duration: '3 h 30',
  description: 'Structurer une application Java professionnelle (Gestion Universitaire – FS Tétouan) avec Maven, MVC, DAO, couche Service, transactions ACID JDBC, protection contre les injections SQL et gestion des droits sur trois profils (Administrateur, Professeur, Étudiant).',
  topics: [
    {
      id: 'ch9-pourquoi-mvc-dao',
      title: 'Organiser une application Java : couches, MVC/DAO et Maven',
      content: `## L'essentiel

- Une application de bureau professionnelle sépare trois plans : **Interface** (Java Swing / JavaFX), **Traitements** (logique métier + contrôle) et **Données** (MySQL \`DBFSTetouan\` via JDBC).
- **MVC** (*Modèle – Vue – Contrôleur*) organise la logique interactive et les responsabilités entre écran, validation et métier.
- **DAO** (*Data Access Object*) isole toutes les requêtes SQL (CRUD) du reste de l’application.
- **Maven** (\`pom.xml\`) standardise l’arborescence du projet, automatise la compilation/construction et gère les dépendances externes (\`mysql-connector-j\`, \`jbcrypt\`, OpenJFX).

:::analogie En mots simples : une entreprise bien découpée
Si une seule classe Java fait tout (affiche les boutons, vérifie les emails et exécute le SQL), la moindre modification casse tout. En rangeant chaque rôle dans son propre package (\`model\`, \`view\`, \`controller\`, \`service\`, \`dao\`, \`util\`) et les bibliothèques dans \`pom.xml\`, chaque équipe travaille proprement sans marcher sur les pieds des autres.
:::

## Structure Maven du projet *Gestion Universitaire* (FS Tétouan)

\`\`\`diagram
type: tree
- GestionUniversitaire/ [accent]
  - pom.xml :: dépendances (mysql-connector-j, jbcrypt) + Java 17
  - src/main/java/
    - ma/uae/gestionuniversitaire/
      - Main.java :: point d'entrée
      - model/ :: Professeur, Etudiant, Departement, Filiere, Module, Note…
      - view/ :: FenetrePrincipale, GestionProfesseur, GestionEtudiant…
      - controller/ :: ProfesseurController, LoginController (MVC strict)
      - service/ :: AuthentificationService, Validation, règles métier
      - dao/ :: ProfesseurDAO, DepartementDAO, EtudiantDAO, NoteDAO…
      - util/ :: Connexion, BaseDeDonnees, SessionUtilisateur
  - src/main/resources/ :: images (logo_fst_tetouan), fichiers FXML / CSS
\`\`\`

### Extrait réel de \`pom.xml\` (TD5 : FS Tétouan)

\`\`\`xml
<project xmlns="http://maven.apache.org/POM/4.0.0">
    <modelVersion>4.0.0</modelVersion>
    <groupId>ma.uae</groupId>
    <artifactId>gestion-universitaire</artifactId>
    <version>1.0</version>
    <properties>
        <maven.compiler.source>17</maven.compiler.source>
        <maven.compiler.target>17</maven.compiler.target>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    </properties>
    <dependencies>
        <dependency>
            <groupId>com.mysql</groupId>
            <artifactId>mysql-connector-j</artifactId>
            <version>9.1.0</version>
        </dependency>
    </dependencies>
</project>
\`\`\`

## Pourquoi ne pas tout mettre dans une seule classe ?

| Défaut d’un code « plat » | Bénéfice de l’architecture MVC + DAO + Maven |
|---|---|
| Requêtes SQL copiées dans chaque bouton Swing | SQL centralisé et réutilisable dans les classes \`*DAO\` |
| Changer de SGBD ou de schéma casse les écrans | Seul le package \`dao\` et \`util/Connexion\` sont impactés |
| Impossible de tester les règles sans lancer Swing | Classes \`model\`, \`service\` et \`dao\` testables isolément |
| JAR téléchargés à la main, chemins cassés | Dépendances déclarées dans \`pom.xml\`, build reproductible |

:::exam Synthèse CH9 (slide 7)
Retenez les quatre piliers à citer en synthèse : **MVC** organise l’application et ses responsabilités, **DAO** isole l’accès aux données, **Maven** gère la structure et les dépendances, et l’ensemble rend l’application **lisible, testable, réutilisable et maintenable**.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 9, *Architecture MVC/DAO & Maven*, slides 1–7 & TD5 (*Gestion Universitaire*).
- [Apache Maven : Introduction to the Standard Directory Layout](https://maven.apache.org/guides/introduction/introduction-to-the-standard-directory-layout.html)
:::`,
      examples: [
        {
          id: 'ch9-couches-architecture',
          title: 'Vérificateur de dépendances entre couches (View -> Controller -> Service -> DAO -> DB)',
          code: `import java.util.*;

public class Main {
    enum Couche { VIEW, CONTROLLER, SERVICE, DAO, MODEL, UTIL }

    static boolean appelAutorise(Couche source, Couche cible) {
        if (cible == Couche.MODEL) return true; // les entités métier circulent entre couches
        return switch (source) {
            case VIEW       -> cible == Couche.CONTROLLER;
            case CONTROLLER -> cible == Couche.SERVICE || cible == Couche.VIEW || cible == Couche.DAO;
            case SERVICE    -> cible == Couche.DAO || cible == Couche.UTIL;
            case DAO        -> cible == Couche.UTIL;
            default         -> false;
        };
    }

    public static void main(String[] args) {
        record Lien(String de, Couche src, String vers, Couche dst) {}
        List<Lien> liens = List.of(
            new Lien("GestionProfesseur", Couche.VIEW, "ProfesseurController", Couche.CONTROLLER),
            new Lien("GestionProfesseur", Couche.VIEW, "Connexion (SQL direct)", Couche.UTIL),
            new Lien("ProfesseurController", Couche.CONTROLLER, "ProfesseurDAO", Couche.DAO),
            new Lien("ProfesseurDAO", Couche.DAO, "Connexion", Couche.UTIL),
            new Lien("ProfesseurDAO", Couche.DAO, "GestionProfesseur (Swing)", Couche.VIEW)
        );

        for (Lien l : liens) {
            boolean ok = appelAutorise(l.src(), l.dst());
            System.out.printf("[%s] %-22s (%-10s) -> %-26s (%s)%n",
                ok ? "OK  " : "NON ", l.de(), l.src(), l.vers(), l.dst());
        }
    }
}
`,
          expected: `[OK  ] GestionProfesseur      (VIEW      ) -> ProfesseurController       (CONTROLLER)
[NON ] GestionProfesseur      (VIEW      ) -> Connexion (SQL direct)     (UTIL)
[OK  ] ProfesseurController   (CONTROLLER) -> ProfesseurDAO              (DAO)
[OK  ] ProfesseurDAO          (DAO       ) -> Connexion                  (UTIL)
[NON ] ProfesseurDAO          (DAO       ) -> GestionProfesseur (Swing)  (VIEW)
`,
          note: 'Matérialise la règle d’or du cours (CH9 slide 5) : « Le DAO ne connaît pas les composants Swing ; la Vue n’a pas à contenir les requêtes SQL ».'
        }
      ]
    },
    {
      id: 'ch9-modele-mvc-projet',
      title: 'MVC dans Gestion Universitaire : pragmatique vs strict',
      content: `## L'essentiel

- Dans *Gestion Universitaire*, le package **\`model\`** contient les entités métier (\`Personne\`, \`Professeur\`, \`Etudiant\`, \`Administrateur\`, \`Departement\`, \`Filiere\`, \`Module\`, \`Note\`, \`Service\`).
- Le package **\`view\`** regroupe les écrans (\`FenetrePrincipale\`, \`GestionProfesseur\`, \`GestionEtudiant\`...).
- **Nuance importante du cours (CH9 slides 3 & 6)** : dans la V1 Swing (\`GestionProfesseur.java\`), les écouteurs et validations sont encore écrits dans la classe Vue (**MVC pragmatique**) ; pour un **MVC strict**, on extrait une classe **\`ProfesseurController.java\`** dédiée à la validation et à la coordination.
- La hiérarchie métier du TD3 fait hériter \`Etudiant\`, \`Professeur\` et \`Administrateur\` d’une classe abstraite \`Personne\`.

:::analogie En mots simples : MVC pragmatique vs MVC strict
- En **MVC pragmatique (V1)**, la fenêtre \`GestionProfesseur\` joue deux rôles à la fois : elle affiche les champs **et** contient les \`if\` de validation dans ses boutons.
- En **MVC strict**, on sort tous ces \`if\` dans une classe séparée \`ProfesseurController\` : la fenêtre devient un simple écran passif, facile à remplacer par JavaFX.
:::

\`\`\`diagram
dir: LR
node v1 "MVC pragmatique (V1)" [amber]
  sub: GestionProfesseur (Vue + Contrôle)
  pos: 0,0
node d1 "ProfesseurDAO" [green]
  pos: 1,0
node v2 "GestionProfesseur (Vue)" [accent]
  pos: 0,1
node c2 "ProfesseurController" [amber]
  sub: Validation + coordination
  pos: 1,1
node d2 "ProfesseurDAO" [green]
  pos: 2,1

v1 -> d1 : couplage direct
v2 -> c2 : événements
c2 -> d2 : MVC strict
\`\`\`

## Correspondance exacte avec le projet FS Tétouan

| Couche | Package | Classes du projet | Responsabilités |
|---|---|---|---|
| **Modèle** | \`ma.uae.gestionuniversitaire.model\` | \`Professeur\`, \`Etudiant\`, \`Departement\`, \`Filiere\`, \`Module\`, \`Note\`, \`Service\`, \`Administrateur\` | Encapsuler les attributs métier, constructeurs, getters/setters, \`toString()\` |
| **Vue** | \`ma.uae.gestionuniversitaire.view\` | \`FenetrePrincipale\`, \`GestionProfesseur\`, \`GestionEtudiant\`... | Construire le formulaire Swing, la \`JTable\`, les menus ; afficher messages |
| **Contrôleur** | \`ma.uae.gestionuniversitaire.controller\` | \`ProfesseurController\`, \`LoginController\`... | Valider les champs (non vides, email avec \`@\`), construire l’objet Modèle, appeler le DAO, rafraîchir la Vue |

### Passage du MVC pragmatique au MVC strict

\`\`\`java
// 1. MVC pragmatique (V1 Swing : GestionProfesseur.java)
btnAjouter.addActionListener(e -> ajouter()); // validation + appel dao.ajouter(p) dans la JFrame

// 2. MVC strict (évolution recommandée CH9 slide 3 & 6)
public class ProfesseurController {
    private final GestionProfesseur vue;
    private final ProfesseurDAO dao;

    public ProfesseurController(GestionProfesseur vue, ProfesseurDAO dao) {
        this.vue = vue;
        this.dao = dao;
        this.vue.getBtnAjouter().addActionListener(e -> ajouter());
    }

    public void ajouter() {
        String nom = vue.getNom();
        String email = vue.getEmail();
        if (nom.isBlank() || !email.contains("@") || email.contains(" ")) {
            vue.afficherMessage("Vérifier les informations, le genre et le département.");
            return;
        }
        Professeur p = new Professeur(0, nom, vue.getPrenom(), email,
                vue.getSpecialite(), vue.getGenre(), vue.getIdDepartement());
        if (dao.ajouter(p)) {
            vue.afficherMessage("Professeur ajouté.");
            vue.remplirTable(dao.afficher());
            vue.viderFormulaire();
        }
    }
}
\`\`\`

:::exam Point d’examen sur l’évolution MVC
Savoir expliquer la **limite** de placer les listeners directement dans \`GestionProfesseur\` (couplage fort Vue/Contrôleur) et comment l’extraction de \`ProfesseurController\` résout ce problème en rendant la logique de validation testable sans interface Swing.
:::`,
      examples: [
        {
          id: 'ch9-mvc-strict-prof',
          title: 'MVC strict : séparation Professeur, ProfesseurView et ProfesseurController',
          code: `import java.util.*;

public class Main {
    // MODEL
    static abstract class Personne {
        protected final int id;
        protected final String nom, prenom, email;
        Personne(int id, String nom, String prenom, String email) {
            this.id = id; this.nom = nom; this.prenom = prenom; this.email = email;
        }
        public int getId() { return id; }
        public String getNom() { return nom; }
        public String getPrenom() { return prenom; }
        public String getEmail() { return email; }
    }

    static class Professeur extends Personne {
        private final String specialite, genre;
        private final int idDepartement;
        Professeur(int id, String nom, String prenom, String email, String spec, String genre, int idDep) {
            super(id, nom, prenom, email);
            this.specialite = spec; this.genre = genre; this.idDepartement = idDep;
        }
        public String getSpecialite() { return specialite; }
        public String getGenre() { return genre; }
        public int getIdDepartement() { return idDepartement; }
    }

    // Contrat de VUE (indépendant de Swing/JavaFX)
    interface ProfesseurView {
        void afficherMessage(String msg);
        void afficherListe(List<Professeur> profs);
    }

    // CONTRÔLEUR strict
    static class ProfesseurController {
        private final ProfesseurView view;
        private final List<Professeur> stockage = new ArrayList<>();
        private int seq = 1;

        ProfesseurController(ProfesseurView view) { this.view = view; }

        void ajouter(String nom, String prenom, String email, String spec, String genre, int idDep) {
            if (nom.isBlank() || prenom.isBlank() || !email.contains("@") || email.contains(" ") || idDep <= 0) {
                view.afficherMessage("Veuillez vérifier les informations saisies.");
                return;
            }
            stockage.add(new Professeur(seq++, nom.trim(), prenom.trim(), email.trim(), spec.trim(), genre, idDep));
            view.afficherMessage("Ajouté avec succès !");
            view.afficherListe(stockage);
        }
    }

    public static void main(String[] args) {
        ProfesseurView vue = new ProfesseurView() {
            @Override public void afficherMessage(String msg) { System.out.println("[Vue] " + msg); }
            @Override public void afficherListe(List<Professeur> profs) {
                for (Professeur p : profs) {
                    System.out.println("  #" + p.getId() + " " + p.getNom() + " " + p.getPrenom()
                        + " (" + p.getSpecialite() + ", dep=" + p.getIdDepartement() + ")");
                }
            }
        };

        ProfesseurController ctrl = new ProfesseurController(vue);
        ctrl.ajouter("Abdoun", "Otman", "o.abdoun@uae.ac.ma", "Génie Logiciel", "Masculin", 1);
        ctrl.ajouter("El Idrissi", "Sara", "email invalide", "Réseaux", "Féminin", 1);
    }
}
`,
          expected: `[Vue] Ajouté avec succès !
  #1 Abdoun Otman (Génie Logiciel, dep=1)
[Vue] Veuillez vérifier les informations saisies.
`,
          note: 'Montre l’héritage `Professeur extends Personne` (TD3) et le découplage d’un `ProfesseurController` testable contre une interface `ProfesseurView` sans aucune dépendance Swing.'
        }
      ]
    },
    {
      id: 'ch9-pattern-dao',
      title: 'Le patron DAO (Data Access Object) et la classe Connexion',
      content: `## L'essentiel

- Le patron **DAO** (*Data Access Object*) encapsule toutes les opérations d’accès à la base de données (\`INSERT\`, \`UPDATE\`, \`DELETE\`, \`SELECT\`) pour une entité donnée (ex. \`ProfesseurDAO\`, \`EtudiantDAO\`, \`DepartementDAO\`).
- La classe utilitaire **\`Connexion\`** centralise les paramètres JDBC (\`URL\`, \`USER\`, \`PASSWORD\`) pour la base \`DBFSTetouan\` et fournit \`getConnection()\`, tandis que \`BaseDeDonnees\` (TD3) crée le schéma si absent.
- Méthodes classiques d’un DAO du cours : \`ajouter(T)\`, \`modifier(T)\`, \`supprimer(int id)\`, \`afficher()\`, \`rechercher(String motCle)\` et \`listerPourCombo()\`.
- Toutes les requêtes paramétrées utilisent **\`PreparedStatement\`** et **\`try-with-resources\`** pour éviter à la fois les injections SQL et les fuites de connexions.

:::analogie En mots simples : le DAO est le traducteur Java ↔ SQL
Votre écran Swing ou JavaFX parle en **objets Java** (\`Professeur\`, \`List<Etudiant>\`), alors que MySQL parle uniquement en **tables et lignes SQL**. Le **DAO** est le traducteur entre les deux : il reçoit un objet \`Professeur\`, exécute l’\`INSERT\` SQL, et renvoie un simple \`boolean\` ou une \`List\`.
:::

\`\`\`diagram
dir: LR
node ctrl "Controller / Service" [accent]
  sub: manipulateur d'objets Professeur
node dao "ProfesseurDAO" [amber]
  sub: ajouter · modifier · supprimer · afficher
node con "util.Connexion" [muted]
  sub: DriverManager.getConnection()
node db "MySQL DBFSTetouan" [green]
  sub: Tables professeur & departement

ctrl -> dao : objet Professeur
dao -> con : ouvre connexion
con -> db : PreparedStatement SQL
\`\`\`

## Classe \`Connexion\` et \`ProfesseurDAO\` (code réel du cours)

\`\`\`java
// ma.uae.gestionuniversitaire.util.Connexion (TD3 / TD5)
public class Connexion {
    private static final String URL = "jdbc:mysql://localhost:3306/DBFSTetouan?useSSL=false";
    private static final String USER = "root";
    private static final String PASSWORD = "FS.Tetouan_2026";

    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(URL, USER, PASSWORD);
    }
    public static Connection getConnexionServeur() throws SQLException {
        return DriverManager.getConnection("jdbc:mysql://localhost:3306/?useSSL=false", USER, PASSWORD);
    }
}

// ma.uae.gestionuniversitaire.dao.ProfesseurDAO (extrait CH9 slide 6 & TD5)
public class ProfesseurDAO {
    public boolean ajouter(Professeur p) {
        String sql = "INSERT INTO professeur (nom, prenom, email, specialite, genre, fkDepartement) "
                   + "VALUES (?, ?, ?, ?, ?, ?)";
        try (Connection cn = Connexion.getConnection();
             PreparedStatement ps = cn.prepareStatement(sql)) {
            ps.setString(1, p.getNom());
            ps.setString(2, p.getPrenom());
            ps.setString(3, p.getEmail());
            ps.setString(4, p.getSpecialite());
            ps.setString(5, p.getGenre());
            ps.setInt(6, p.getIdDepartement());
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            e.printStackTrace();
            return false;
        }
    }

    public List<Object[]> afficher() {
        List<Object[]> liste = new ArrayList<>();
        String sql = "SELECT p.idProfesseur, p.nom, p.prenom, p.email, p.specialite, p.genre, "
                   + "d.nomdep AS departement FROM professeur p "
                   + "INNER JOIN departement d ON p.fkDepartement = d.idDepartement ORDER BY p.nom";
        try (Connection cn = Connexion.getConnection();
             Statement st = cn.createStatement();
             ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                liste.add(new Object[]{
                    rs.getInt("idProfesseur"), rs.getString("nom"), rs.getString("prenom"),
                    rs.getString("email"), rs.getString("specialite"), rs.getString("genre"),
                    rs.getString("departement")
                });
            }
        } catch (SQLException e) { e.printStackTrace(); }
        return liste;
    }
}
\`\`\`

## Les 4 avantages du pattern DAO (CH9 slide 4)

1. **Séparation** nette entre l’interface graphique et la base de données.
2. **Réutilisation** du code SQL : le même \`ProfesseurDAO\` sert aux interfaces console, Swing et JavaFX.
3. **Centralisation** des opérations CRUD (y compris les jointures \`INNER JOIN\` et les \`LIKE ?\`).
4. **Maintenance et évolutivité** facilitées : renommer une colonne ou changer de SGBD n’impacte que le DAO.

:::astuce Définir une interface générique \`CrudDAO<T>\`
Déclarer une interface \`interface CrudDAO<T>\` permet d’injecter un \`ProfesseurDaoMySQL\` en production et un \`ProfesseurDaoMemoire\` lors des tests unitaires sans changer une seule ligne du Contrôleur !
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 9, *Patron DAO & Connexion*, slides 4–6 & TD3/TD5.
- [Oracle JDBC Tutorial : Using Prepared Statements](https://docs.oracle.com/javase/tutorial/jdbc/basics/prepared.html)
:::

:::source Support officiel · CH9 Architecture MVC/DAO (Diapos 3, 5 & 6)
- assets/java/cours/ch9-p03-mvc.webp | Diapo 3 : Principe général du modèle MVC
- assets/java/cours/ch9-p05-dao.webp | Diapo 5 : Le pattern DAO pour isoler l’accès aux données
- assets/java/cours/ch9-p06-mvc-dao-flux.webp | Diapo 6 : Cheminement complet d’une opération MVC + DAO
:::`,
      examples: [
        {
          id: 'ch9-dao-multifichier',
          title: 'Multi-fichiers : Departement, Professeur, ProfesseurDAO (CRUD + jointure + recherche)',
          code: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        ProfesseurDAO dao = new ProfesseurDAO();
        dao.ajouterDepartement(new Departement(1, "Informatique"));
        dao.ajouterDepartement(new Departement(2, "Physique"));

        dao.ajouter(new Professeur(0, "Abdoun", "Otman", "o.abdoun@uae.ac.ma", "Génie Logiciel", "Masculin", 1));
        dao.ajouter(new Professeur(0, "Berrada", "Hajar", "h.berrada@uae.ac.ma", "Optique", "Féminin", 2));
        dao.ajouter(new Professeur(0, "Chraibi", "Amine", "a.chraibi@uae.ac.ma", "Bases de Données", "Masculin", 1));

        System.out.println("=== afficher() (avec INNER JOIN departement) ===");
        for (Object[] row : dao.afficher()) System.out.println("  " + Arrays.toString(row));

        System.out.println("=== rechercher(\\"info\\") ===");
        for (Object[] row : dao.rechercher("info")) System.out.println("  " + Arrays.toString(row));

        dao.supprimer(2);
        System.out.println("=== listerPourCombo() après supprimer(2) ===");
        System.out.println("  " + dao.listerPourCombo());
    }
}
`,
          extraFiles: [
            {
              name: 'Departement.java',
              code: `public class Departement {
    private final int id;
    private final String nom;
    public Departement(int id, String nom) { this.id = id; this.nom = nom; }
    public int getId() { return id; }
    public String getNom() { return nom; }
    @Override public String toString() { return nom; }
}
`
            },
            {
              name: 'Professeur.java',
              code: `public class Professeur {
    private int id;
    private final String nom, prenom, email, specialite, genre;
    private final int idDepartement;
    public Professeur(int id, String nom, String prenom, String email, String specialite, String genre, int idDepartement) {
        this.id = id; this.nom = nom; this.prenom = prenom; this.email = email;
        this.specialite = specialite; this.genre = genre; this.idDepartement = idDepartement;
    }
    public int getId() { return id; }
    public void setId(int id) { this.id = id; }
    public String getNom() { return nom; }
    public String getPrenom() { return prenom; }
    public String getEmail() { return email; }
    public String getSpecialite() { return specialite; }
    public String getGenre() { return genre; }
    public int getIdDepartement() { return idDepartement; }
    @Override public String toString() { return nom + " " + prenom; }
}
`
            },
            {
              name: 'ProfesseurDAO.java',
              code: `import java.util.*;

public class ProfesseurDAO {
    private final Map<Integer, Departement> departements = new LinkedHashMap<>();
    private final Map<Integer, Professeur> professeurs = new LinkedHashMap<>();
    private int seq = 1;

    public void ajouterDepartement(Departement d) { departements.put(d.getId(), d); }

    public boolean ajouter(Professeur p) {
        if (!departements.containsKey(p.getIdDepartement())) return false;
        p.setId(seq++);
        professeurs.put(p.getId(), p);
        return true;
    }

    public boolean supprimer(int id) { return professeurs.remove(id) != null; }

    public List<Object[]> afficher() {
        List<Object[]> res = new ArrayList<>();
        for (Professeur p : professeurs.values()) {
            String nomDep = departements.get(p.getIdDepartement()).getNom();
            res.add(new Object[]{ p.getId(), p.getNom(), p.getPrenom(), p.getSpecialite(), nomDep });
        }
        return res;
    }

    public List<Object[]> rechercher(String mot) {
        String q = mot.toLowerCase();
        return afficher().stream()
            .filter(row -> Arrays.stream(row).anyMatch(v -> String.valueOf(v).toLowerCase().contains(q)))
            .toList();
    }

    public List<Professeur> listerPourCombo() {
        return new ArrayList<>(professeurs.values());
    }
}
`
            }
          ],
          expected: `=== afficher() (avec INNER JOIN departement) ===
  [1, Abdoun, Otman, Génie Logiciel, Informatique]
  [2, Berrada, Hajar, Optique, Physique]
  [3, Chraibi, Amine, Bases de Données, Informatique]
=== rechercher("info") ===
  [1, Abdoun, Otman, Génie Logiciel, Informatique]
  [3, Chraibi, Amine, Bases de Données, Informatique]
=== listerPourCombo() après supprimer(2) ===
  [Abdoun Otman, Chraibi Amine]
`,
          note: 'Exemple multi-fichiers reproduisant exactement les signatures et méthodes (`ajouter`, `afficher`, `rechercher`, `supprimer`, `listerPourCombo`) du vrai `ProfesseurDAO.java` du TD5.'
        }
      ]
    },
    {
      id: 'ch9-flux-operation-mvc-dao',
      title: 'Cheminement en 5 étapes d’une opération MVC + DAO',
      content: `## L'essentiel

- Lorsqu’un utilisateur clique sur **« Ajouter »** dans \`GestionProfesseur\`, l’opération suit exactement **5 étapes** (CH9 slide 5) :
  1. **View** : saisie dans le formulaire et clic sur \`btnAjouter\`.
  2. **Contrôle** : lecture + validation des champs, instanciation de l’objet métier \`Professeur\`.
  3. **DAO** : appel \`professeurDAO.ajouter(p)\` et préparation du \`PreparedStatement\`.
  4. **MySQL** : exécution de l’\`INSERT INTO professeur ...\` dans \`DBFSTetouan\`.
  5. **Retour à la View** : résultat booléen → message de confirmation (\`JOptionPane\`) → actualisation du \`JTable\` + réinitialisation du formulaire (\`vider()\`).
- La même séquence en 5 étapes s’applique à **Modifier** (avec \`idSelectionne\`), **Supprimer** (avec confirmation) et **Rechercher**.

## Diagramme de séquence d’un ajout complet

\`\`\`diagram
dir: TB
node view "1. VIEW : GestionProfesseur" [accent]
  sub: Saisie formulaire + clic btnAjouter
  pos: 0,0
node ctrl "2. CONTRÔLE : valider & instancier" [amber]
  sub: Vérifie champs · crée new Professeur(...)
  pos: 0,1
node err "JOptionPane erreur (STOP)" [red]
  pos: 1,1
node dao "3. DAO : ProfesseurDAO.ajouter(p)"
  sub: PreparedStatement + bind des 6 paramètres
  pos: 0,2
node sql "4. MYSQL : DBFSTetouan.professeur" [green]
  sub: Insère la ligne (vérifie FK fkDepartement)
  pos: 0,3
node ret "5. RETOUR À LA VIEW" [accent]
  sub: JOptionPane → afficher() → vider()
  pos: 0,4

view -> ctrl : ActionEvent
ctrl -.-> err : invalide
ctrl -> dao : objet Professeur
dao -> sql : SQL INSERT
sql -> ret : executeUpdate() > 0
\`\`\`

## Gestion des clés étrangères lors de la sélection d’une ligne

Dans \`GestionProfesseur.java\` (TD5), la \`JTable\` affiche le **nom du département** (ex. « Informatique »), jamais l’ID technique. Lorsqu’on clique sur une ligne pour la modifier :

1. On stocke \`idSelectionne\` (colonne 0).
2. On remplit les \`JTextField\` et on coche le bon \`JRadioButton\`.
3. On parcourt le \`JComboBox<Departement>\` pour sélectionner automatiquement le département dont \`d.getNom().equalsIgnoreCase(nomDepartement)\`.
4. Au clic sur **Modifier**, on récupère \`((Departement) cbDepartement.getSelectedItem()).getId()\` pour l’\`UPDATE\`.

:::exam Question classique d’architecture
Si on vous demande de **décrire le cheminement d’un ajout ou d’une modification en MVC + DAO**, numérotez clairement les **5 étapes** (View → Contrôle → DAO → MySQL → Retour à la View) et rappelez ce qui transite entre chaque étape : **événement → objet métier → requête SQL → booléen/résultat → rafraîchissement du tableau**.
:::`,
      examples: [
        {
          id: 'ch9-flux-5-etapes',
          title: 'Traçage des 5 étapes MVC + DAO sur ajout, erreur de validation et modification',
          code: `import java.util.*;

public class Main {
    record Prof(int id, String nom, String email, int idDep) {}

    static class MockMySQL {
        final Map<Integer, String> deps = Map.of(1, "Informatique", 2, "Mathématiques");
        final Map<Integer, Prof> table = new LinkedHashMap<>();
        int seq = 1;

        boolean insert(Prof p) {
            System.out.println("  [4. MySQL] INSERT INTO professeur VALUES (?, ?, ?) -> dep=" + p.idDep());
            if (!deps.containsKey(p.idDep())) return false;
            int id = seq++;
            table.put(id, new Prof(id, p.nom(), p.email(), p.idDep()));
            return true;
        }
        boolean update(Prof p) {
            System.out.println("  [4. MySQL] UPDATE professeur SET nom=?, email=?, fkDepartement=? WHERE id=" + p.id());
            if (!table.containsKey(p.id()) || !deps.containsKey(p.idDep())) return false;
            table.put(p.id(), p);
            return true;
        }
    }

    static class ProfDAO {
        final MockMySQL db;
        ProfDAO(MockMySQL db) { this.db = db; }
        boolean ajouter(Prof p) {
            System.out.println("  [3. DAO]   ProfesseurDAO.ajouter(" + p.nom() + ")");
            return db.insert(p);
        }
        boolean modifier(Prof p) {
            System.out.println("  [3. DAO]   ProfesseurDAO.modifier(id=" + p.id() + ")");
            return db.update(p);
        }
    }

    static class Workflow {
        final MockMySQL db = new MockMySQL();
        final ProfDAO dao = new ProfDAO(db);

        void simulerClicAjouter(String nom, String email, int idDep) {
            System.out.println("[1. View] Clic Ajouter (" + nom + ")");
            if (nom.isBlank() || !email.contains("@") || email.contains(" ")) {
                System.out.println("  [2. Contrôle] Validation échouée -> STOP (aucun appel DAO)");
                return;
            }
            System.out.println("  [2. Contrôle] Champs valides -> création objet Professeur");
            boolean ok = dao.ajouter(new Prof(0, nom, email, idDep));
            System.out.println("  [5. Retour View] ok=" + ok + " -> JTable rechargée (" + db.table.size() + " ligne(s))");
        }

        void simulerClicModifier(int id, String nom, String email, int idDep) {
            System.out.println("[1. View] Clic Modifier (id=" + id + ")");
            System.out.println("  [2. Contrôle] Validation OK -> Professeur(id=" + id + ")");
            boolean ok = dao.modifier(new Prof(id, nom, email, idDep));
            System.out.println("  [5. Retour View] ok=" + ok + " -> " + db.table.get(id));
        }
    }

    public static void main(String[] args) {
        Workflow wf = new Workflow();
        wf.simulerClicAjouter("Abdoun", "o.abdoun@uae.ac.ma", 1);
        wf.simulerClicAjouter("Invalide", "sans_arobase", 1);
        wf.simulerClicModifier(1, "Abdoun", "otman.abdoun@uae.ac.ma", 2);
    }
}
`,
          expected: `[1. View] Clic Ajouter (Abdoun)
  [2. Contrôle] Champs valides -> création objet Professeur
  [3. DAO]   ProfesseurDAO.ajouter(Abdoun)
  [4. MySQL] INSERT INTO professeur VALUES (?, ?, ?) -> dep=1
  [5. Retour View] ok=true -> JTable rechargée (1 ligne(s))
[1. View] Clic Ajouter (Invalide)
  [2. Contrôle] Validation échouée -> STOP (aucun appel DAO)
[1. View] Clic Modifier (id=1)
  [2. Contrôle] Validation OK -> Professeur(id=1)
  [3. DAO]   ProfesseurDAO.modifier(id=1)
  [4. MySQL] UPDATE professeur SET nom=?, email=?, fkDepartement=? WHERE id=1
  [5. Retour View] ok=true -> Prof[id=1, nom=Abdoun, email=otman.abdoun@uae.ac.ma, idDep=2]
`,
          note: 'Suit les 5 étapes exactes du schéma CH9 slide 5 et montre qu’une validation ratée à l’étape 2 bloque tout appel inutile au DAO et à MySQL.'
        }
      ]
    },
    {
      id: 'ch9-couche-service-transactions',
      title: 'Couche Service, validations métier et transactions JDBC (TD4)',
      content: `## L'essentiel

- La couche **Service** (ex. \`GestionNote\`, \`AuthentificationService\`, \`Validation\`) s’intercale entre le Contrôleur et les DAO pour porter les **règles métier complexes** et coordonner plusieurs tables dans une même **transaction**.
- Règles du **TD4 Partie 1** (\`DBFSTetouan\`) :
  - Une note doit être comprise entre **0 et 20**, rattachée à un étudiant, un module appartenant à la **filière de cet étudiant**, une session (\`Normale\` ou \`Rattrapage\`) et l’année universitaire par défaut \`2026/2027\`.
- **Suppressions transactionnelles (TD4 Q4)** avec \`cn.setAutoCommit(false)\`, \`cn.commit()\` et \`cn.rollback()\` :
  1. Supprimer un **étudiant** et toutes ses **évaluations** associées de façon atomique.
  2. Supprimer une **filière**, ses **modules** et les **notes** correspondantes **sans jamais supprimer les étudiants inscrits** (qui doivent être réaffectés préalablement).

:::analogie En mots simples : le virement bancaire « tout ou rien »
Si vous supprimez une filière, ses modules et ses notes en 3 requêtes séparées et qu’une erreur survient à la 3e, la base reste cassée à moitié. Avec \`setAutoCommit(false)\`, MySQL met tout en attente : si les 3 étapes passent → **\`commit()\`** valide l’ensemble ; si une seule échoue → **\`rollback()\`** annule tout proprement.
:::

\`\`\`diagram
dir: LR
node start "setAutoCommit(false)" [accent]
node chk "Vérifier étudiants = 0" [amber]
node del "DELETE note → module → filiere" [accent]
node ok "commit()" [green]
  sub: Validation atomique
node ko "rollback()" [red]
  sub: Annulation totale

start -> chk
chk -> del : 0 étudiant
chk -.-> ko : étudiants présents
del -> ok : succès
del -.-> ko : SQLException
\`\`\`

## Suppression transactionnelle d’une filière (TD4 Q4 : JDBC réel)

\`\`\`java
public void supprimerFiliereTransactionnel(int idFiliere) throws SQLException {
    Connection cn = Connexion.getConnection();
    try {
        cn.setAutoCommit(false); // 1. Démarre la transaction

        // Vérifier qu'aucun étudiant n'est encore inscrit dans cette filière
        try (PreparedStatement verif = cn.prepareStatement(
                "SELECT COUNT(*) FROM etudiant WHERE fkFiliere = ?")) {
            verif.setInt(1, idFiliere);
            try (ResultSet rs = verif.executeQuery()) {
                if (rs.next() && rs.getInt(1) > 0) {
                    throw new IllegalStateException("Réaffectez d'abord les étudiants de cette filière !");
                }
            }
        }

        // 2. Supprimer les notes des modules de la filière (respect FK)
        try (PreparedStatement psNotes = cn.prepareStatement(
                "DELETE FROM note WHERE fkModule IN (SELECT idModule FROM module WHERE fkFiliere = ?)")) {
            psNotes.setInt(1, idFiliere);
            psNotes.executeUpdate();
        }
        // 3. Supprimer les modules de la filière
        try (PreparedStatement psMod = cn.prepareStatement("DELETE FROM module WHERE fkFiliere = ?")) {
            psMod.setInt(1, idFiliere);
            psMod.executeUpdate();
        }
        // 4. Supprimer la filière elle-même
        try (PreparedStatement psFil = cn.prepareStatement("DELETE FROM filiere WHERE idFiliere = ?")) {
            psFil.setInt(1, idFiliere);
            psFil.executeUpdate();
        }

        cn.commit(); // Tout a réussi : validation atomique
    } catch (Exception ex) {
        cn.rollback(); // Annule TOUTES les suppressions partielles
        throw ex;
    } finally {
        cn.setAutoCommit(true);
        cn.close();
    }
}
\`\`\`

:::piege Ordre de suppression avec clés étrangères !
Pour éviter \`SQLIntegrityConstraintViolationException\`, on supprime toujours des **tables enfants vers les tables parents** : d’abord \`NOTE\`, ensuite \`MODULE\`, puis \`FILIERE\` (ou \`NOTE\` puis \`ETUDIANT\`). Et en cas d’exception, le \`rollback()\` garantit qu’aucune suppression partielle ne subsiste.
:::

:::exam Pourquoi une couche Service ?
Si la logique de transaction multi-tables (Notes + Modules + Filière) était dans \`FiliereDAO\`, ce DAO devrait connaître les tables \`note\` et \`module\`, brisant sa responsabilité unique. La couche **Service** orchestre les DAO et borne les transactions.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : TD4 Partie 1 (Q3 & Q4, *Suppressions transactionnelles sur DBFSTetouan*).
- [Oracle JDBC Tutorial : Using Transactions](https://docs.oracle.com/javase/tutorial/jdbc/basics/transactions.html)
:::`,
      examples: [
        {
          id: 'ch9-service-transactions-td4',
          title: 'Simulation TD4 Q4 : suppression transactionnelle (étudiant+notes, filière protégée)',
          code: `import java.util.*;

public class Main {
    record Etudiant(int id, String nom, int idFiliere) {}
    record Module(int id, String nom, int idFiliere) {}
    record Note(int idEtudiant, int idModule, double valeur, String session, String annee) {}

    static class BaseUniversitaire {
        Map<Integer, String> filieres = new LinkedHashMap<>();
        Map<Integer, Etudiant> etudiants = new LinkedHashMap<>();
        Map<Integer, Module> modules = new LinkedHashMap<>();
        List<Note> notes = new ArrayList<>();

        void ajouterNote(int idEtu, int idMod, double val, String session) {
            if (val < 0 || val > 20) throw new IllegalArgumentException("Note hors [0..20] : " + val);
            Etudiant e = etudiants.get(idEtu);
            Module m = modules.get(idMod);
            if (e == null || m == null || e.idFiliere() != m.idFiliere())
                throw new IllegalArgumentException("Incohérence étudiant/filière/module");
            notes.add(new Note(idEtu, idMod, val, session, "2026/2027"));
        }

        void supprimerEtudiantTransaction(int idEtu) {
            var snapEtu = new LinkedHashMap<>(etudiants);
            var snapNotes = new ArrayList<>(notes);
            try {
                if (!etudiants.containsKey(idEtu)) throw new IllegalStateException("Étudiant introuvable");
                notes.removeIf(n -> n.idEtudiant() == idEtu);
                etudiants.remove(idEtu);
                System.out.println("[COMMIT] Étudiant #" + idEtu + " et ses notes supprimés.");
            } catch (Exception ex) {
                etudiants = snapEtu; notes = snapNotes;
                System.out.println("[ROLLBACK] " + ex.getMessage());
            }
        }

        void supprimerFiliereTransaction(int idFil) {
            var snapFil = new LinkedHashMap<>(filieres);
            var snapMod = new LinkedHashMap<>(modules);
            var snapNotes = new ArrayList<>(notes);
            try {
                boolean aDesEtudiants = etudiants.values().stream().anyMatch(e -> e.idFiliere() == idFil);
                if (aDesEtudiants) throw new IllegalStateException("Impossible : étudiants encore inscrits dans filière " + idFil);
                Set<Integer> modsSuppr = new HashSet<>();
                modules.values().stream().filter(m -> m.idFiliere() == idFil).forEach(m -> modsSuppr.add(m.id()));
                notes.removeIf(n -> modsSuppr.contains(n.idModule()));
                modsSuppr.forEach(modules::remove);
                filieres.remove(idFil);
                System.out.println("[COMMIT] Filière #" + idFil + " et ses modules supprimés.");
            } catch (Exception ex) {
                filieres = snapFil; modules = snapMod; notes = snapNotes;
                System.out.println("[ROLLBACK] " + ex.getMessage());
            }
        }
    }

    public static void main(String[] args) {
        BaseUniversitaire db = new BaseUniversitaire();
        db.filieres.put(1, "IIDL");
        db.filieres.put(2, "SMI");
        db.modules.put(10, new Module(10, "Java Avancé", 1));
        db.etudiants.put(100, new Etudiant(100, "Amina", 1));
        db.etudiants.put(101, new Etudiant(101, "Omar", 1));
        db.ajouterNote(100, 10, 16.5, "Normale");
        db.ajouterNote(101, 10, 14.0, "Normale");

        // 1. Suppression transactionnelle d'un étudiant et ses notes
        db.supprimerEtudiantTransaction(100);
        // 2. Tentative de suppression de la filière IIDL alors qu'Omar y est encore inscrit
        db.supprimerFiliereTransaction(1);
        // 3. Réaffectation d'Omar vers SMI (filière 2), puis suppression propre d'IIDL
        db.etudiants.put(101, new Etudiant(101, "Omar", 2));
        db.supprimerFiliereTransaction(1);
        System.out.println("État final -> filières=" + db.filieres.values() + ", étudiants=" + db.etudiants.size() + ", notes=" + db.notes.size());
    }
}
`,
          expected: `[COMMIT] Étudiant #100 et ses notes supprimés.
[ROLLBACK] Impossible : étudiants encore inscrits dans filière 1
[COMMIT] Filière #1 et ses modules supprimés.
État final -> filières=[SMI], étudiants=1, notes=0
`,
          note: 'Reproduit fidèlement les règles et les deux suppressions transactionnelles exigées par le TD4 Partie 1 (Q3 et Q4) sur `DBFSTetouan`.'
        }
      ]
    },
    {
      id: 'ch9-authentification-profils-securite',
      title: 'Authentification sécurisée, injection SQL, BCrypt et 3 profils (TD4 & TD5)',
      content: `## L'essentiel

- **Authentification sécurisée (TD4 Partie 2 & TD5 Partie 2)** : les mots de passe ne sont **jamais stockés en clair** en base mais hachés (ex. **BCrypt** via \`org.mindrot:jbcrypt\`), et la vérification passe obligatoirement par **\`PreparedStatement\`**.
- **Injection SQL (Examen Rattrapage 2026 Q3)** : consiste à injecter des fragments SQL dans un champ de saisie lorsque la requête est construite par concaténation de chaînes.
- Après connexion réussie, on enregistre la **date/heure de connexion** (colonne \`derniere_connexion\` dans \`COMPTE_UTILISATEUR\` en TD4, ou table \`Connect\` dans l’examen de rattrapage).
- **Contrôle d’accès sur 3 profils (TD5 Partie 2)** : \`Administrateur\` (CRUD complet), \`Professeur\` (ses modules et étudiants), \`Étudiant\` (sa filière, ses modules et ses notes) ; les droits sont vérifiés **avant chaque opération** via une session utilisateur (\`SessionUtilisateur\`).

:::analogie En mots simples : formulaire à cases fixes vs feuille libre
Concaténer du SQL avec \`+\` revient à laisser l’utilisateur écrire directement dans votre contrat : il peut rajouter \`OR '1'='1'\` pour contourner la signature. Un \`PreparedStatement\` pré-imprime le contrat avec des cases fixes \`?\` : tout ce que tape l’utilisateur reste une simple donnée texte, jamais une commande SQL.
:::

## Principe et 3 exemples d’attaques SQL Injection (Rattrapage 2026 Q3)

Supposons une requête **vulnérable** construite par concaténation :
\`String sql = "SELECT * FROM User WHERE Login='" + login + "' AND Passwd='" + pass + "'";\`

| # | Saisie malveillante (attaque) | Requête SQL réellement exécutée | Contre-mesure efficace |
|---|---|---|---|
| **1** | Login : \`' OR '1'='1' -- \` | \`WHERE Login='' OR '1'='1' -- ' AND Passwd='...'\` → toujours vrai, **contournement complet** | **\`PreparedStatement\`** avec paramètres \`?\` (séparation stricte code SQL / données) |
| **2** | Login : \`admin' -- \` | \`WHERE Login='admin' -- ' AND Passwd='...'\` → le test du mot de passe est commenté | **\`PreparedStatement\`** + vérification du hash **BCrypt** côté Java (\`BCrypt.checkpw\`) |
| **3** | Login : \`'; DROP TABLE User; -- \` | Tente une requête empilée destructrice (ou extraction \`UNION SELECT\`) | **\`PreparedStatement\`** + **validation stricte** (whitelist alphanumérique) + **moindre privilège** du compte SQL (interdire \`DROP\`) |

### Authentification sécurisée avec \`PreparedStatement\` + BCrypt (TD4/TD5)

\`\`\`java
public Compte connecter(String login, String motDePasseClair, String profil) throws SQLException {
    String sql = "SELECT idCompte, login, motDePasseHash, typeProfil "
               + "FROM COMPTE_UTILISATEUR WHERE login = ? AND typeProfil = ?";
    try (Connection cn = Connexion.getConnection();
         PreparedStatement ps = cn.prepareStatement(sql)) {
        ps.setString(1, login.trim());
        ps.setString(2, profil);
        try (ResultSet rs = ps.executeQuery()) {
            if (rs.next()) {
                String hash = rs.getString("motDePasseHash");
                if (BCrypt.checkpw(motDePasseClair, hash)) {
                    mettreAJourDerniereConnexion(cn, rs.getInt("idCompte"));
                    return new Compte(rs.getInt("idCompte"), rs.getString("login"), rs.getString("typeProfil"));
                }
            }
        }
    }
    return null; // Échec : ne jamais révéler si c'est le login ou le mot de passe qui est faux
}
\`\`\`

## Matrice des droits des 3 profils (TD5 Partie 2)

| Opération | Administrateur | Professeur | Étudiant |
|---|---|---|---|
| CRUD Départements / Filières / Modules / Professeurs / Étudiants | **Autorisé** | Refusé | Refusé |
| Consulter / saisir notes de **ses modules** | **Autorisé** | **Autorisé** (ses modules) | Refusé |
| Consulter son profil, sa filière, ses modules et **ses propres notes** | **Autorisé** | **Son espace** | **Autorisé** (lecture seule) |

:::exam Double vérification des droits
Masquer un bouton dans la Vue ne suffit pas : l’application doit **contrôler le profil en session** (\`SessionUtilisateur\`) **avant l’exécution de chaque opération** dans le Contrôleur/Service (exigence explicite du TD5 Partie 2).
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : TD4 Partie 2, TD5 Partie 2 (3 profils) & Examen Rattrapage 2026 Q3–Q4.
- [OWASP : SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)
:::`,
      examples: [
        {
          id: 'ch9-auth-sqli-rbac',
          title: 'Simulation : blocage SQL Injection, authentification hachée, journal Connect et RBAC 3 profils',
          code: `import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

public class Main {
    enum Profil { ADMINISTRATEUR, PROFESSEUR, ETUDIANT }
    record Compte(int id, String login, String hash, Profil profil) {}

    static String sha256(String s) {
        try {
            byte[] b = MessageDigest.getInstance("SHA-256").digest(("SEL_FST:" + s).getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte x : b) sb.append(String.format("%02x", x));
            return sb.toString();
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    static class AuthService {
        private final Map<String, Compte> comptes = new LinkedHashMap<>();
        private final List<String> tableConnect = new ArrayList<>();
        private Compte session;

        void inscrire(int id, String login, String mdp, Profil p) {
            comptes.put(login, new Compte(id, login, sha256(mdp), p));
        }

        // Simulation PreparedStatement : la valeur est comparée littéralement, jamais interprétée comme SQL
        boolean connecter(String login, String mdp, Profil profilAttendu) {
            Compte c = comptes.get(login);
            if (c != null && c.profil() == profilAttendu && c.hash().equals(sha256(mdp))) {
                session = c;
                tableConnect.add("IDUser=" + c.id() + " (" + c.login() + ", " + c.profil() + ")");
                System.out.println("[AUTH OK] Connecté : " + c.login() + " [" + c.profil() + "]");
                return true;
            }
            System.out.println("[AUTH REFUSÉE] login=" + login + " [" + profilAttendu + "]");
            return false;
        }

        void executerAction(String action, Set<Profil> autorises) {
            if (session == null || !autorises.contains(session.profil())) {
                System.out.println("  [ACCÈS INTERDIT] " + action + " pour " + (session == null ? "Anonyme" : session.profil()));
                return;
            }
            System.out.println("  [AUTORISÉ] " + action + " par " + session.login());
        }
    }

    public static void main(String[] args) {
        AuthService auth = new AuthService();
        auth.inscrire(1, "admin", "Admin#2026", Profil.ADMINISTRATEUR);
        auth.inscrire(2, "o.abdoun", "Prof#2026", Profil.PROFESSEUR);
        auth.inscrire(3, "salma.b", "Etu#2026", Profil.ETUDIANT);

        // 1. Tentative d'injection SQL -> échoue proprement
        auth.connecter("' OR '1'='1' -- ", "nimporte", Profil.ADMINISTRATEUR);

        // 2. Connexion Étudiant -> peut voir ses notes, mais pas supprimer un département
        auth.connecter("salma.b", "Etu#2026", Profil.ETUDIANT);
        auth.executerAction("Consulter mes notes", Set.of(Profil.ADMINISTRATEUR, Profil.ETUDIANT));
        auth.executerAction("Supprimer un département", Set.of(Profil.ADMINISTRATEUR));

        // 3. Connexion Administrateur -> accès CRUD complet
        auth.connecter("admin", "Admin#2026", Profil.ADMINISTRATEUR);
        auth.executerAction("Supprimer un département", Set.of(Profil.ADMINISTRATEUR));
        System.out.println("Journal Connect : " + auth.tableConnect);
    }
}
`,
          expected: `[AUTH REFUSÉE] login=' OR '1'='1' --  [ADMINISTRATEUR]
[AUTH OK] Connecté : salma.b [ETUDIANT]
  [AUTORISÉ] Consulter mes notes par salma.b
  [ACCÈS INTERDIT] Supprimer un département pour ETUDIANT
[AUTH OK] Connecté : admin [ADMINISTRATEUR]
  [AUTORISÉ] Supprimer un département par admin
Journal Connect : [IDUser=3 (salma.b, ETUDIANT), IDUser=1 (admin, ADMINISTRATEUR)]
`,
          note: 'Démontre la protection contre l’injection SQL (comparaison paramétrée + mot de passe haché salé), l’enregistrement dans le journal `Connect` et le contrôle d’accès RBAC sur les 3 profils du TD5.'
        }
      ]
    },
    {
      id: 'ch9-td-examen',
      title: 'TD & Examen : Synthèse MVC/DAO (GestionUniversitaire & StoreDB)',
      content: `## L'essentiel

- Ce sujet propose une synthèse prête pour l’examen combinant **TD3–TD5 (*Gestion Universitaire*)**, **Examen Normale 2026 (Q9 MVC)** et **Examen Rattrapage 2026 (Q3 SQL Injection)**.
- Savoir **dessiner le diagramme de couches** (View → Controller → Service → DAO → Connexion/MySQL) et nommer précisément les classes de chaque package Maven.
- Savoir justifier le rôle de **chaque couche** en une phrase précise et donner un exemple concret d’interaction entre \`Etudiant\`, \`Note\`, \`NoteDAO\` et \`SessionUtilisateur\`.

## Exercice 1 : Conception MVC + DAO pour la gestion des Notes (TD4–TD5)

> **Énoncé** : Dans l’application *Gestion Universitaire* (\`DBFSTetouan\`), décrivez les classes à créer dans les packages \`model\`, \`dao\`, \`service\`, \`controller\` et \`view\` pour permettre à un professeur de saisir la note d’un étudiant (entre 0 et 20, session Normale/Rattrapage, année \`2026/2027\`) et à un étudiant de consulter sa moyenne.

### Corrigé synthétique

| Package | Classes | Rôle concret |
|---|---|---|
| \`model\` | \`Etudiant\`, \`Module\`, \`Note\` | Porte \`idNote\`, \`valeurNote\`, \`session\`, \`anneeUniversitaire\`, \`fkEtudiant\`, \`fkModule\` |
| \`util\` | \`Connexion\`, \`SessionUtilisateur\` | Connexion JDBC à \`DBFSTetouan\` + profil connecté (\`Administrateur\`, \`Professeur\`, \`Etudiant\`) |
| \`dao\` | \`NoteDAO\`, \`EtudiantDAO\`, \`ModuleDAO\` | \`PreparedStatement\` pour \`INSERT/UPDATE/SELECT\` avec \`INNER JOIN\` (nom étudiant + nom module) |
| \`service\` | \`NoteService\` | Vérifie le droit du profil, la plage \`[0, 20]\`, la cohérence étudiant–filière–module et calcule la moyenne |
| \`controller\` | \`GestionNoteController\` | Orchestre les événements de la vue, appelle \`NoteService\`, gère les messages d’erreur |
| \`view\` | \`GestionNote\` | Formulaire (\`JComboBox<Etudiant>\`, \`JComboBox<Module>\`, \`JSpinner\` note, \`JComboBox\` session) + \`JTable\` |

## Exercice 2 : Checklist de réponse rapide pour l’examen

1. **Pourquoi MVC + DAO ?** Séparation des responsabilités, absence de SQL dans Swing/JavaFX, réutilisabilité du DAO et maintenance facilitée.
2. **Comment sécuriser l’authentification ?** \`PreparedStatement\` (contre SQL Injection) + hachage BCrypt + validation des entrées + journalisation \`Connect\` + contrôle des droits par profil.
3. **Comment sécuriser une suppression en cascade ?** Transaction JDBC : \`setAutoCommit(false)\` → suppressions enfants vers parents → \`commit()\`, et \`rollback()\` dans le \`catch\`.

:::exam Dernier contrôle avant de rendre sa copie
Vérifiez toujours que vos classes \`*DAO\` ferment leurs ressources avec **\`try-with-resources\`**, n’importent **aucune classe \`javax.swing.*\` ou \`javafx.*\`**, et utilisent **\`PreparedStatement\`** dès qu’une variable utilisateur entre dans une requête SQL.
:::

:::source Énoncé officiel · TD 5 Java (MVC / DAO & Swing)
- assets/java/tds/td5-java.webp | Feuille officielle du TD N°5 Java
:::`,
      examples: [
        {
          id: 'ch9-td-synthese-univ',
          title: 'Application complète MVC + Service + DAO + 3 profils (Gestion Universitaire)',
          code: `import java.util.*;

public class Main {
    enum Profil { ADMINISTRATEUR, PROFESSEUR, ETUDIANT }
    record Session(String login, Profil profil) {}
    record Note(int idEtudiant, String module, double valeur, String sessionExam) {}

    // DAO
    static class NoteDAO {
        private final List<Note> tableNotes = new ArrayList<>();
        void insert(Note n) { tableNotes.add(n); }
        List<Note> findByEtudiant(int idEtu) {
            return tableNotes.stream().filter(n -> n.idEtudiant() == idEtu).toList();
        }
    }

    // SERVICE (règles métier + contrôle des droits)
    static class NoteService {
        private final NoteDAO dao;
        NoteService(NoteDAO dao) { this.dao = dao; }

        void saisirNote(Session s, int idEtu, String module, double val, String sessionExam) {
            if (s.profil() == Profil.ETUDIANT)
                throw new SecurityException("Un étudiant ne peut pas saisir de note");
            if (val < 0 || val > 20)
                throw new IllegalArgumentException("Note invalide (doit être dans [0..20])");
            if (!sessionExam.equals("Normale") && !sessionExam.equals("Rattrapage"))
                throw new IllegalArgumentException("Session invalide");
            dao.insert(new Note(idEtu, module, val, sessionExam));
        }

        double calculerMoyenne(int idEtu) {
            List<Note> notes = dao.findByEtudiant(idEtu);
            return notes.stream().mapToDouble(Note::valeur).average().orElse(0.0);
        }
    }

    // CONTRÔLEUR + VUE simulée
    static class NoteController {
        private final NoteService service;
        NoteController(NoteService service) { this.service = service; }

        void actionSaisir(Session s, int idEtu, String mod, double val, String sess) {
            try {
                service.saisirNote(s, idEtu, mod, val, sess);
                System.out.println("[OK] " + s.login() + " a saisi " + val + "/20 en " + mod + " (" + sess + ")");
            } catch (RuntimeException ex) {
                System.out.println("[REFUS] " + ex.getMessage());
            }
        }
        void actionConsulterMoyenne(Session s, int idEtu) {
            System.out.printf(Locale.US, "[%s] Moyenne étudiant #%d = %.2f/20%n",
                s.profil(), idEtu, service.calculerMoyenne(idEtu));
        }
    }

    public static void main(String[] args) {
        NoteController ctrl = new NoteController(new NoteService(new NoteDAO()));
        Session prof = new Session("o.abdoun", Profil.PROFESSEUR);
        Session etu  = new Session("salma.b", Profil.ETUDIANT);

        ctrl.actionSaisir(prof, 101, "Java Avancé", 17.5, "Normale");
        ctrl.actionSaisir(prof, 101, "Bases de Données", 15.5, "Normale");
        ctrl.actionSaisir(prof, 101, "Réseaux", 22.0, "Normale");
        ctrl.actionSaisir(etu,  101, "Réseaux", 20.0, "Normale");
        ctrl.actionConsulterMoyenne(etu, 101);
    }
}
`,
          expected: `[OK] o.abdoun a saisi 17.5/20 en Java Avancé (Normale)
[OK] o.abdoun a saisi 15.5/20 en Bases de Données (Normale)
[REFUS] Note invalide (doit être dans [0..20])
[REFUS] Un étudiant ne peut pas saisir de note
[ETUDIANT] Moyenne étudiant #101 = 16.50/20
`,
          note: 'Relie l’ensemble des couches (NoteDAO, NoteService, NoteController, Session par profil) sur le cas réel de saisie et consultation de notes de `GestionUniversitaire`.'
        }
      ]
    }
  ]
});
