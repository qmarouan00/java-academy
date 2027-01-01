window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch5',
  number: 5,
  title: 'Manipulation de la base de données avec JDBC',
  duration: '4 h 00',
  description: 'Connecter une application Java à MySQL avec JDBC : pilote Connector/J, les 5 étapes, classe DBConnection, Statement, ResultSet, PreparedStatement, CallableStatement, métadonnées et CRUD TD3/TD4/StoreDB.',
  topics: [
    {
      id: 'ch5-architecture-jdbc',
      title: 'Architecture JDBC, driver MySQL Connector/J et les 5 étapes',
      content: `## L'essentiel

- **JDBC** (*Java Database Connectivity*, package **\`java.sql.*\`**) est l’API standard Java permettant d’envoyer des requêtes SQL vers un SGBDR et d’exploiter leurs résultats.
- Un **driver JDBC** spécifique au SGBD (ex. **MySQL Connector/J** : \`mysql-connector-j-8.x.jar\` ou dépendance Maven) traduit les appels Java en protocole réseau MySQL.
- **Les 5 étapes officielles du cours** :
  1. **Enregistrer le pilote** : \`Class.forName("com.mysql.cj.jdbc.Driver")\` (automatique depuis JDBC 4.0, mais souvent demandé à l’examen).
  2. **Créer la connexion** : \`DriverManager.getConnection(url, user, password)\`.
  3. **Créer l’objet de requête** : \`Statement\` ou \`PreparedStatement\`.
  4. **Exécuter la requête** : \`executeQuery\` (SELECT) ou \`executeUpdate\` (INSERT/UPDATE/DELETE/DDL).
  5. **Fermer les ressources** : \`close()\` (idéalement automatique via \`try-with-resources\`).

## Architecture JDBC et dépendance Maven

:::diagram
dir: TB
node app "Application Java" [accent]
  sub: DriverManager, Connection, Statement
  note: import java.sql.*;
node driver "Driver MySQL Connector/J" [amber]
  sub: mysql-connector-j.jar
  note: com.mysql.cj.jdbc.Driver
node mysql "Serveur MySQL" [green]
  sub: DBFSTetouan / StoreDB

app -> driver : API JDBC standard
driver -> mysql : TCP port 3306
:::

\`\`\`xml
<!-- Dépendance Maven du pilote MySQL Connector/J (TD 4) -->
<dependency>
    <groupId>com.mysql</groupId>
    <artifactId>mysql-connector-j</artifactId>
    <version>8.0.33</version>
</dependency>
\`\`\`

## Les 5 étapes en code Java réel

\`\`\`java
import java.sql.*;

// 1. Charger le pilote (optionnel en JDBC 4+, classique à l'examen)
Class.forName("com.mysql.cj.jdbc.Driver");

// 2. Ouvrir la connexion (URL + utilisateur + mot de passe)
String url = "jdbc:mysql://localhost:3306/DBFSTetouan?useSSL=false&serverTimezone=UTC";
Connection conn = DriverManager.getConnection(url, "root", "");

// 3. Créer le Statement
Statement stmt = conn.createStatement();

// 4. Exécuter la requête et lire le ResultSet
ResultSet rs = stmt.executeQuery("SELECT idEtudiant, nom FROM ETUDIANT");
while (rs.next()) {
    System.out.println(rs.getInt("idEtudiant") + " - " + rs.getString("nom"));
}

// 5. Fermer la connexion (ferme aussi Statement et ResultSet associés)
conn.close();
\`\`\`

:::exam À retenir pour l’examen
- **Format de l’URL JDBC MySQL** : \`jdbc:mysql://<hôte>:<port>/<nom_base>\` (ex. \`jdbc:mysql://localhost:3306/DBFSTetouan\`).
- Les 3 informations minimales passées à \`DriverManager.getConnection\` : **URL**, **utilisateur** et **mot de passe**.
- **Nom du driver MySQL 8+** : \`com.mysql.cj.jdbc.Driver\` (l’ancien \`com.mysql.jdbc.Driver\` est déprécié).
:::

:::piege Oublier le JAR Connector/J dans le classpath
Si \`mysql-connector-j\` n’est pas ajouté au projet (ou au \`pom.xml\`), \`Class.forName\` lève \`ClassNotFoundException\` et \`DriverManager.getConnection\` lève \`SQLException: No suitable driver found\`.
:::

:::source Support officiel · CH5 JDBC (Diapos 3 & 15)
- assets/java/cours/ch5-p03-jdbc.webp | Diapo 3 : Architecture JDBC (Java Database Connectivity)
- assets/java/cours/ch5-p15-5steps.webp | Diapo 15 : Les 5 étapes clés d’une connexion JDBC
:::`,
      examples: [
        {
          id: 'ch5-architecture-demo',
          title: 'Simulation des 5 étapes JDBC sur une URL jdbc:mysql',
          code: `import java.util.List;

public class Main {
    static class MiniDriverManager {
        private static boolean driverCharge = false;

        static void chargerPilote(String classePilote) {
            if (!"com.mysql.cj.jdbc.Driver".equals(classePilote)) {
                throw new IllegalArgumentException("Pilote inconnu : " + classePilote);
            }
            driverCharge = true;
            System.out.println("Étape 1 : Pilote chargé -> " + classePilote);
        }

        static MiniConnection getConnection(String url, String user, String pwd) {
            if (!driverCharge || !url.startsWith("jdbc:mysql://")) {
                throw new IllegalStateException("No suitable driver found for " + url);
            }
            String base = url.substring(url.lastIndexOf('/') + 1).split("\\\\?")[0];
            System.out.println("Étape 2 : Connexion ouverte -> base=" + base + ", user=" + user);
            return new MiniConnection(base);
        }
    }

    static class MiniConnection implements AutoCloseable {
        final String base;
        boolean ouverte = true;
        MiniConnection(String base) { this.base = base; }
        List<String> executeQuery(String sql) {
            System.out.println("Étapes 3-4 : Statement -> " + sql);
            return List.of("1 - Benali Amine", "2 - Alami Sara");
        }
        @Override public void close() {
            ouverte = false;
            System.out.println("Étape 5 : Connexion fermée (" + base + ")");
        }
    }

    public static void main(String[] args) {
        MiniDriverManager.chargerPilote("com.mysql.cj.jdbc.Driver");
        String url = "jdbc:mysql://localhost:3306/DBFSTetouan?serverTimezone=UTC";
        try (MiniConnection cn = MiniDriverManager.getConnection(url, "app_java", "***")) {
            for (String ligne : cn.executeQuery("SELECT idEtudiant, nom FROM ETUDIANT")) {
                System.out.println("  ResultSet : " + ligne);
            }
        }
    }
}
`,
          expected: `Étape 1 : Pilote chargé -> com.mysql.cj.jdbc.Driver
Étape 2 : Connexion ouverte -> base=DBFSTetouan, user=app_java
Étapes 3-4 : Statement -> SELECT idEtudiant, nom FROM ETUDIANT
  ResultSet : 1 - Benali Amine
  ResultSet : 2 - Alami Sara
Étape 5 : Connexion fermée (DBFSTetouan)
`,
          note: 'Cette simulation pure Java reproduit exactement les 5 étapes JDBC du cours (`Class.forName`, `DriverManager.getConnection`, `Statement`, `ResultSet`, `close()` automatique par `try-with-resources`).'
        }
      ]
    },
    {
      id: 'ch5-connexion-exceptions',
      title: 'Classe DBConnection / Connexion, try-with-resources et SQLException',
      content: `## L'essentiel

- Pour éviter de dupliquer l’URL, l’utilisateur et le mot de passe dans chaque classe métier, on centralise l’accès dans une classe utilitaire **\`DBConnection\`** / **\`Connexion\`** (TD 3, TD 4) ou **\`ConnexionBD\`** (Examen \`StoreDB\` Q1).
- **\`SQLException\`** (\`java.sql.SQLException\`) est une exception **vérifiée (*checked*)** : tout appel JDBC impose \`try/catch\` ou \`throws SQLException\`.
- Informations de diagnostic sur \`SQLException\` : \`getMessage()\` (description), \`getSQLState()\` (code standard SQL à 5 caractères), \`getErrorCode()\` (code numérique MySQL, ex. **1062** doublon \`UNIQUE\`, **1451** violation \`FK\`).
- **\`try-with-resources\`** garantit la fermeture automatique de \`Connection\`, \`Statement\` et \`ResultSet\` même si une exception survient.

## Classe Connexion du TD 4 (et ConnexionBD de l’Examen StoreDB)

\`\`\`java
package ma.fst.serie4;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

public class Connexion {
    private static final String URL =
        "jdbc:mysql://localhost:3306/DBFSTetouan?useSSL=false&serverTimezone=UTC";
    private static final String USER = "app_java";
    private static final String PASSWORD = "secret";

    public static Connection getConnexion() throws SQLException {
        return DriverManager.getConnection(URL, USER, PASSWORD);
    }
}
\`\`\`

## Interpréter les codes SQLException les plus fréquents

| Code erreur MySQL | \`SQLState\` | Cause fréquente | Réaction recommandée |
|---|---|---|---|
| **1045** | \`28000\` | Mauvais login / mot de passe | Vérifier identifiants MySQL |
| **1049** | \`42000\` | Base de données inconnue (\`Unknown database\`) | Vérifier l’URL ou exécuter \`CREATE DATABASE\` |
| **1062** | \`23000\` | Doublon \`PRIMARY KEY\` ou \`UNIQUE\` (ex. même CNE) | Afficher « CNE ou APOGEE déjà enregistré » |
| **1451 / 1452** | \`23000\` | Violation de clé étrangère (\`FOREIGN KEY\`) | Vérifier l’existence du parent ou supprimer les enfants |

:::exam Question 1 : Examen Normale 2026 (StoreDB, 2 pts)
Pour écrire \`ConnexionBD\` à l’examen : déclarez les constantes \`URL = "jdbc:mysql://localhost:3306/StoreDB"\`, \`USER\`, \`PASSWORD\`, une méthode \`public static Connection getConnection() throws SQLException\` appelant \`DriverManager.getConnection(URL, USER, PASSWORD)\` (avec \`Class.forName("com.mysql.cj.jdbc.Driver")\` si demandé).
:::

:::piege Fuites de connexions
Ne jamais ouvrir une \`Connection\` sans la fermer : sur MySQL, le nombre de connexions simultanées (\`max_connections\`) finit par saturer. Utilisez systématiquement \`try (Connection cn = Connexion.getConnexion()) { ... }\`.
:::`,
      examples: [
        {
          id: 'ch5-connexion-demo',
          title: 'Diagnostic structuré de SQLException (codes 1049, 1062, 1451) et AutoCloseable',
          code: `import java.sql.SQLException;

public class Main {
    static String traduireErreurMySQL(SQLException e) {
        return switch (e.getErrorCode()) {
            case 1045 -> "Accès refusé : vérifiez l'utilisateur ou le mot de passe.";
            case 1049 -> "Base de données introuvable : créez DBFSTetouan d'abord.";
            case 1062 -> "Doublon détecté (CNE ou APOGEE déjà existant).";
            case 1451 -> "Suppression impossible : des enregistrements dépendants existent.";
            default   -> "Erreur SQL (" + e.getSQLState() + ") : " + e.getMessage();
        };
    }

    static void simulerOperation(String op) throws SQLException {
        switch (op) {
            case "BASE_ABSENTE" -> throw new SQLException("Unknown database 'DBInconnue'", "42000", 1049);
            case "DOUBLON_CNE"  -> throw new SQLException("Duplicate entry 'P130045' for key 'cne'", "23000", 1062);
            case "FK_BLOCK"     -> throw new SQLException("Cannot delete parent row", "23000", 1451);
            default             -> System.out.println("Opération réussie : " + op);
        }
    }

    public static void main(String[] args) {
        for (String test : new String[]{"SELECT_OK", "BASE_ABSENTE", "DOUBLON_CNE", "FK_BLOCK"}) {
            try {
                simulerOperation(test);
            } catch (SQLException e) {
                System.out.println("Code " + e.getErrorCode() + " [" + e.getSQLState() + "] -> " + traduireErreurMySQL(e));
            }
        }
    }
}
`,
          expected: `Opération réussie : SELECT_OK
Code 1049 [42000] -> Base de données introuvable : créez DBFSTetouan d'abord.
Code 1062 [23000] -> Doublon détecté (CNE ou APOGEE déjà existant).
Code 1451 [23000] -> Suppression impossible : des enregistrements dépendants existent.
`,
          note: 'L’exemple instancie de vraies `java.sql.SQLException` du JDK (sans driver externe) pour montrer comment exploiter `getErrorCode()` et `getSQLState()` afin de fournir des messages clairs à l’utilisateur.'
        }
      ]
    },
    {
      id: 'ch5-statement-crud',
      title: 'Interface Statement : executeQuery, executeUpdate et execute',
      content: `## L'essentiel

- Un objet **\`Statement\`** (\`conn.createStatement()\`) envoie des requêtes SQL **statiques** (sans paramètres saisis par l’utilisateur).
- **Trois méthodes d’exécution** à ne jamais confondre :
  - **\`executeQuery(sql)\`** : réservé aux requêtes **\`SELECT\`** → renvoie un **\`ResultSet\`**.
  - **\`executeUpdate(sql)\`** : pour **\`INSERT\`**, **\`UPDATE\`**, **\`DELETE\`** et ordres **LDD** (\`CREATE\`, \`DROP\`, \`ALTER\`) → renvoie un **\`int\`** (nombre de lignes modifiées, ou \`0\` pour LDD).
  - **\`execute(sql)\`** : générique (renvoie \`true\` si un \`ResultSet\` est produit, \`false\` pour un compte de mise à jour).
- **Règle de sécurité (CH6)** : n’utilisez \`Statement\` que pour des requêtes **fixes sans entrée utilisateur** ; dès qu’il y a une variable utilisateur, passez à **\`PreparedStatement\`**.

## Comparatif des 3 méthodes de Statement

| Méthode | Type de requête SQL | Valeur de retour |
|---|---|---|
| \`ResultSet executeQuery(String sql)\` | \`SELECT\` uniquement | Objet \`ResultSet\` à parcourir |
| \`int executeUpdate(String sql)\` | \`INSERT\`, \`UPDATE\`, \`DELETE\`, \`CREATE\`, \`DROP\` | Nombre de lignes affectées (ou \`0\` en LDD) |
| \`boolean execute(String sql)\` | Toute requête (type inconnu à l’avance) | \`true\` si \`ResultSet\`, \`false\` sinon |

## Exemples du cours CH5 (DDL + DML + LIKE)

\`\`\`java
try (Connection cn = Connexion.getConnexion();
     Statement st = cn.createStatement()) {

    // LDD : création de base ou de table
    st.executeUpdate("CREATE DATABASE IF NOT EXISTS DBTest");
    st.executeUpdate("CREATE TABLE IF NOT EXISTS DEPARTEMENT ("
        + "idDepartement INT AUTO_INCREMENT PRIMARY KEY, nomdep VARCHAR(100) NOT NULL)");

    // LMD : insertion et mise à jour
    int nbIns = st.executeUpdate("INSERT INTO DEPARTEMENT(nomdep) VALUES ('Informatique')");
    int nbMaj = st.executeUpdate("UPDATE DEPARTEMENT SET nomdep='Génie Info' WHERE idDepartement=1");

    // Consultation avec clause LIKE (exemple statique)
    try (ResultSet rs = st.executeQuery("SELECT * FROM DEPARTEMENT WHERE nomdep LIKE '%Info%'")) {
        while (rs.next()) {
            System.out.println(rs.getInt("idDepartement") + " : " + rs.getString("nomdep"));
        }
    }
}
\`\`\`

:::exam Piège d’examen fréquent
Appeler \`executeQuery("INSERT INTO ...")\` ou \`executeUpdate("SELECT ...")\` provoque une **\`SQLException\`** à l’exécution ! Associez toujours : **\`SELECT\` → \`executeQuery\`** et **\`INSERT/UPDATE/DELETE/DDL\` → \`executeUpdate\`**.
:::

:::piege Attention à la concaténation avec Statement
Concaténer une saisie clavier dans un \`Statement\` (\`"WHERE nom LIKE '" + saisie + "%'"\`) ouvre une faille d’**injection SQL** (CH6). Utilisez \`PreparedStatement\` dès qu’une donnée provient de l’utilisateur.
:::`,
      examples: [
        {
          id: 'ch5-statement-demo',
          title: 'Mini Statement : dispatch executeUpdate (DDL/DML) et executeQuery (LIKE)',
          code: `import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    static class MiniStatement {
        private final Map<Integer, String> departements = new LinkedHashMap<>();
        private int seq = 1;

        int executeUpdate(String sql) {
            String u = sql.trim().toUpperCase();
            if (u.startsWith("SELECT")) {
                throw new IllegalStateException("SQLException: executeUpdate interdit pour SELECT");
            }
            if (u.startsWith("CREATE TABLE")) {
                System.out.println("[DDL] Table créée (retour = 0)");
                return 0;
            }
            if (u.startsWith("INSERT")) {
                String nom = sql.substring(sql.indexOf("'") + 1, sql.lastIndexOf("'"));
                departements.put(seq++, nom);
                return 1;
            }
            if (u.startsWith("UPDATE")) {
                if (departements.containsKey(1)) {
                    departements.put(1, "Informatique et IA");
                    return 1;
                }
                return 0;
            }
            if (u.startsWith("DELETE")) {
                return departements.remove(2) != null ? 1 : 0;
            }
            return 0;
        }

        List<String> executeQueryLike(String motif) {
            return departements.entrySet().stream()
                .filter(e -> e.getValue().contains(motif))
                .map(e -> e.getKey() + " | " + e.getValue())
                .toList();
        }
    }

    public static void main(String[] args) {
        MiniStatement st = new MiniStatement();
        st.executeUpdate("CREATE TABLE DEPARTEMENT (id INT, nomdep VARCHAR(100))");
        System.out.println("INSERT 1 -> " + st.executeUpdate("INSERT INTO DEPARTEMENT VALUES ('Informatique')") + " ligne");
        System.out.println("INSERT 2 -> " + st.executeUpdate("INSERT INTO DEPARTEMENT VALUES ('Mathématiques')") + " ligne");
        System.out.println("INSERT 3 -> " + st.executeUpdate("INSERT INTO DEPARTEMENT VALUES ('Info Industrielle')") + " ligne");
        System.out.println("UPDATE #1 -> " + st.executeUpdate("UPDATE DEPARTEMENT SET nomdep='Informatique et IA' WHERE id=1") + " ligne");
        System.out.println("DELETE #2 -> " + st.executeUpdate("DELETE FROM DEPARTEMENT WHERE id=2") + " ligne");
        System.out.println("SELECT LIKE '%Info%' : " + st.executeQueryLike("Info"));
    }
}
`,
          expected: `[DDL] Table créée (retour = 0)
INSERT 1 -> 1 ligne
INSERT 2 -> 1 ligne
INSERT 3 -> 1 ligne
UPDATE #1 -> 1 ligne
DELETE #2 -> 1 ligne
SELECT LIKE '%Info%' : [1 | Informatique et IA, 3 | Info Industrielle]
`,
          note: '`executeUpdate` retourne `0` pour le DDL (`CREATE TABLE`) et le nombre de lignes affectées pour `INSERT`, `UPDATE`, `DELETE`, tandis que `SELECT ... LIKE` filtre les enregistrements correspondants.'
        }
      ]
    },
    {
      id: 'ch5-resultset-mapping',
      title: 'ResultSet : parcours, types SQL/Java et mapping d’objets métier',
      content: `## L'essentiel

- **\`ResultSet\`** représente la table des résultats renvoyée par \`executeQuery()\`. Initialement, son **curseur** est placé **avant la première ligne** : il faut appeler **\`rs.next()\`** avant toute lecture.
- \`while (rs.next())\` parcourt plusieurs lignes ; \`if (rs.next())\` suffit pour une recherche par clé unique (ex. \`WHERE apogee = ?\` ou \`SELECT COUNT(*)\`).
- **Lecture des colonnes** : préférez le **nom (ou alias) de colonne** (\`rs.getString("nomFiliere")\`) plutôt que l’indice (qui commence à **1**, jamais à 0 !).
- **Correspondance des types** : \`INT → getInt\`, \`VARCHAR → getString\`, \`DOUBLE/DECIMAL → getDouble\`, \`DATE → getDate\`, \`BOOLEAN → getBoolean\`. Pour un entier nullable, testez \`rs.wasNull()\` ou utilisez \`rs.getObject("fkFiliere", Integer.class)\`.

## Parcours et mapping vers un objet Etudiant

\`\`\`java
List<Etudiant> liste = new ArrayList<>();
String sql = "SELECT e.idEtudiant, e.nom, e.prenom, e.cne, e.apogee, f.nom AS nomFiliere "
           + "FROM ETUDIANT e LEFT JOIN FILIERE f ON e.fkFiliere = f.idFiliere "
           + "ORDER BY e.nom";

try (Connection cn = Connexion.getConnexion();
     PreparedStatement ps = cn.prepareStatement(sql);
     ResultSet rs = ps.executeQuery()) {

    while (rs.next()) {
        Etudiant e = new Etudiant(
            rs.getInt("idEtudiant"),
            rs.getString("nom"),
            rs.getString("prenom"),
            rs.getString("cne"),
            rs.getString("apogee"),
            rs.getString("nomFiliere") // peut valoir null avec LEFT JOIN
        );
        liste.add(e);
    }
}
\`\`\`

## Types SQL ↔ Méthodes ResultSet

| Type SQL MySQL | Méthode \`ResultSet\` | Type Java | Si la colonne est \`SQL NULL\` |
|---|---|---|---|
| \`INT\` / \`INTEGER\` | \`getInt("col")\` | \`int\` | Retourne \`0\` (\`wasNull() == true\`) |
| \`DOUBLE\` / \`DECIMAL\` | \`getDouble("col")\` | \`double\` | Retourne \`0.0\` (\`wasNull() == true\`) |
| \`VARCHAR\` / \`TEXT\` | \`getString("col")\` | \`String\` | Retourne \`null\` |
| \`DATE\` | \`getDate("col")\` | \`java.sql.Date\` | Retourne \`null\` (convertible via \`.toLocalDate()\`) |
| \`TIMESTAMP\` / \`DATETIME\` | \`getTimestamp("col")\` | \`java.sql.Timestamp\` | Retourne \`null\` |

:::exam Pièges d’examen sur ResultSet
- **Oublier \`rs.next()\`** avant \`rs.getString(...)\` provoque \`SQLException: Before start of result set\`.
- Les indices de colonnes JDBC commencent à **1** (\`rs.getInt(1)\`), pas à 0 !
- Pour un \`LEFT JOIN\`, une colonne \`INT\` nulle renvoyée par \`getInt()\` vaut \`0\` : utilisez \`getObject("col", Integer.class)\` ou \`rs.wasNull()\` pour distinguer \`0\` de \`NULL\`.
:::

:::astuce Séparation DAO / Modèle
Mapper chaque ligne du \`ResultSet\` vers une \`List<Etudiant>\` (ou \`List<Produit>\`) découple votre logique métier et votre interface Swing (Élément 3) de la base de données.
:::`,
      examples: [
        {
          id: 'ch5-resultset-demo',
          title: 'Simulation d’un ResultSet avec curseur, wasNull() et mapping vers List<Etudiant>',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class Main {
    static class MiniResultSet {
        private final List<Map<String, Object>> lignes;
        private int curseur = -1;
        private boolean dernierNull = false;

        MiniResultSet(List<Map<String, Object>> lignes) { this.lignes = lignes; }

        boolean next() {
            curseur++;
            return curseur < lignes.size();
        }

        private Object lire(String col) {
            if (curseur < 0 || curseur >= lignes.size()) {
                throw new IllegalStateException("Curseur hors limites : appelez next() !");
            }
            Object v = lignes.get(curseur).get(col);
            dernierNull = (v == null);
            return v;
        }

        int getInt(String col) {
            Object v = lire(col);
            return (v == null) ? 0 : (Integer) v;
        }

        String getString(String col) {
            Object v = lire(col);
            return (v == null) ? null : v.toString();
        }

        boolean wasNull() { return dernierNull; }
    }

    record EtudiantVue(int id, String nom, String apogee, String filiere) {
        @Override public String toString() {
            return "ID=" + id + " | " + nom + " | APOGEE=" + apogee + " | Filière=" + (filiere == null ? "(Aucune)" : filiere);
        }
    }

    public static void main(String[] args) {
        MiniResultSet rs = new MiniResultSet(List.of(
            Map.of("idEtudiant", 1, "nom", "Benali Amine", "apogee", "220010", "nomFiliere", "IIDL"),
            new java.util.HashMap<>() {{
                put("idEtudiant", 2); put("nom", "Idrissi Youssef"); put("apogee", "220015"); put("nomFiliere", null);
            }}
        ));

        List<EtudiantVue> etudiants = new ArrayList<>();
        while (rs.next()) {
            String filiere = rs.getString("nomFiliere");
            boolean sansFiliere = rs.wasNull();
            etudiants.add(new EtudiantVue(rs.getInt("idEtudiant"), rs.getString("nom"), rs.getString("apogee"), filiere));
            if (sansFiliere) System.out.println("Info : étudiant sans filière détecté via wasNull()");
        }
        for (EtudiantVue e : etudiants) System.out.println("  " + e);
    }
}
`,
          expected: `Info : étudiant sans filière détecté via wasNull()
  ID=1 | Benali Amine | APOGEE=220010 | Filière=IIDL
  ID=2 | Idrissi Youssef | APOGEE=220015 | Filière=(Aucune)
`,
          note: 'Le curseur démarre à `-1` (avant la première ligne) : la boucle `while (rs.next())` avance ligne par ligne et `wasNull()` signale les valeurs SQL `NULL`.'
        }
      ]
    },
    {
      id: 'ch5-prepared-callable',
      title: 'PreparedStatement, CallableStatement, clés générées et import par lots',
      content: `## L'essentiel

- JDBC fournit **3 types de Statement** (slide 98 du cours) :
  - **\`Statement\`** : requête SQL fixe sans paramètre.
  - **\`PreparedStatement\`** : requête **précompilée et paramétrée** avec des marqueurs **\`?\`** (numérotés à partir de **1**) → plus rapide en boucle et **protège contre l’injection SQL** (CH6).
  - **\`CallableStatement\`** : appelle une **procédure stockée** sur le serveur (\`{call nom_proc(?, ?)}\`) avec paramètres \`IN\` / \`OUT\`.
- **Clés auto-incrémentées** : passer \`Statement.RETURN_GENERATED_KEYS\` à \`prepareStatement(sql, ...)\` puis lire \`ps.getGeneratedKeys()\`.
- **Import de N enregistrements** (fichier texte ou Excel \`listprd.xls\` vu en cours et à l’Examen 2026) : réutiliser un seul \`PreparedStatement\` dans une boucle avec \`addBatch()\` + \`executeBatch()\`.

## PreparedStatement : paramètres, null et clés générées

\`\`\`java
String sql = "INSERT INTO ETUDIANT(nom, prenom, email, cne, apogee, fkFiliere) VALUES(?,?,?,?,?,?)";
try (Connection cn = Connexion.getConnexion();
     PreparedStatement ps = cn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {

    ps.setString(1, "Benali");
    ps.setString(2, "Amine");
    ps.setString(3, "amine@uae.ac.ma");
    ps.setString(4, "P130045");
    ps.setString(5, "2200145");
    ps.setInt(6, 1);                      // ou ps.setNull(6, Types.INTEGER) si NULL

    int lignes = ps.executeUpdate();
    try (ResultSet cles = ps.getGeneratedKeys()) {
        if (cles.next()) {
            int nouvelId = cles.getInt(1); // ID généré par AUTO_INCREMENT
        }
    }
}
\`\`\`

## Insertion par lots (Batch) et CallableStatement

\`\`\`java
// Import de N produits (ex. depuis un fichier tabulé) avec batch
String sql = "INSERT INTO Produit(NomPrd, Prix, RefCategorie) VALUES(?,?,?)";
try (PreparedStatement ps = cn.prepareStatement(sql)) {
    for (String[] col : lignesFichier) {
        ps.setString(1, col[0]);
        ps.setDouble(2, Double.parseDouble(col[1]));
        ps.setInt(3, Integer.parseInt(col[2]));
        ps.addBatch();
    }
    int[] resultats = ps.executeBatch();
}

// Procédure stockée avec CallableStatement
try (CallableStatement cs = cn.prepareCall("{call calculer_moyenne_etudiant(?, ?)}")) {
    cs.setInt(1, 1);                      // paramètre IN
    cs.registerOutParameter(2, Types.DOUBLE); // paramètre OUT
    cs.execute();
    double moy = cs.getDouble(2);
}
\`\`\`

:::exam À retenir pour l’examen
- Les marqueurs \`?\` d’un \`PreparedStatement\` sont **indexés à partir de 1** et ne doivent **jamais** être entourés d’apostrophes (\`WHERE apogee = ?\`, pas \`WHERE apogee = '?'\`).
- Lors de l’appel à \`ps.executeQuery()\` ou \`ps.executeUpdate()\`, on **ne repasse pas** la chaîne \`sql\` en argument (elle a déjà été fournie à \`prepareStatement(sql)\`).
- Pour insérer une valeur SQL \`NULL\` sur une clé étrangère optionnelle (comme \`fkDepartement\` dans \`GestionFiliere.java\` du TD 4), utilisez \`ps.setNull(3, Types.INTEGER)\`.
:::

:::piege Erreur classique
Écrire \`ps.executeUpdate(sql)\` sur un \`PreparedStatement\` exécute la méthode héritée de \`Statement\` avec les \`?\` non remplacés et échoue en \`SQLException\`. Appelez toujours \`ps.executeUpdate()\` **sans argument**.
:::`,
      examples: [
        {
          id: 'ch5-prepared-demo',
          title: 'Simulation PreparedStatement (index 1-based, RETURN_GENERATED_KEYS et batch)',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class Main {
    static class MiniPreparedStatement {
        private final String sql;
        private final Object[] params;
        private final List<Object[]> batch = new ArrayList<>();
        private int autoInc = 100;

        MiniPreparedStatement(String sql) {
            this.sql = sql;
            int nbMarqueurs = (int) sql.chars().filter(c -> c == '?').count();
            this.params = new Object[nbMarqueurs];
        }

        void setString(int idx, String val) { params[idx - 1] = val; }
        void setDouble(int idx, double val) { params[idx - 1] = val; }
        void setInt(int idx, int val)       { params[idx - 1] = val; }

        void addBatch() { batch.add(params.clone()); }

        List<Integer> executeBatch(List<String> tableProduits) {
            List<Integer> cles = new ArrayList<>();
            for (Object[] row : batch) {
                int id = ++autoInc;
                tableProduits.add(String.format(Locale.ROOT, "IdPrd=%d | %s | %.2f DH | Cat=%d",
                    id, row[0], (Double) row[1], (Integer) row[2]));
                cles.add(id);
            }
            batch.clear();
            return cles;
        }
    }

    public static void main(String[] args) {
        List<String> tableProduits = new ArrayList<>();
        // Simulation d'un fichier tabulé listprd.xls (NomPrd \t Prix \t RefCategorie)
        String[] lignes = {
            "Souris Sans Fil\\t149.0\\t1",
            "Écran 24 pouces\\t1350.0\\t1",
            "Cahier Java\\t45.5\\t2"
        };

        MiniPreparedStatement ps = new MiniPreparedStatement(
            "INSERT INTO Produit(NomPrd, Prix, RefCategorie) VALUES(?,?,?)");
        for (String ligne : lignes) {
            String[] c = ligne.split("\\t");
            ps.setString(1, c[0]);
            ps.setDouble(2, Double.parseDouble(c[1]));
            ps.setInt(3, Integer.parseInt(c[2]));
            ps.addBatch();
        }

        List<Integer> ids = ps.executeBatch(tableProduits);
        System.out.println("Lot inséré (" + ids.size() + " produits), clés générées : " + ids);
        for (String p : tableProduits) System.out.println("  " + p);
    }
}
`,
          expected: `Lot inséré (3 produits), clés générées : [101, 102, 103]
  IdPrd=101 | Souris Sans Fil | 149.00 DH | Cat=1
  IdPrd=102 | Écran 24 pouces | 1350.00 DH | Cat=1
  IdPrd=103 | Cahier Java | 45.50 DH | Cat=2
`,
          note: 'Les paramètres `?` sont indexés à partir de 1. La réutilisation d’un `PreparedStatement` avec `addBatch()` / `executeBatch()` est le mécanisme idéal pour importer un fichier (comme `listprd.xls` à l’Examen 2026).'
        }
      ]
    },
    {
      id: 'ch5-metadata',
      title: 'Métadonnées JDBC : ResultSetMetaData et DatabaseMetaData',
      content: `## L'essentiel

- Les **métadonnées** (*données sur les données*, slide 104 du cours) permettent d’inspecter dynamiquement la structure d’un résultat SQL ou du serveur de base de données sans la connaître à l’avance.
- **\`ResultSetMetaData\`** (\`rs.getMetaData()\`) décrit les **colonnes** d’un \`ResultSet\` : \`getColumnCount()\`, \`getColumnName(i)\`, \`getColumnLabel(i)\`, \`getColumnTypeName(i)\`, \`isNullable(i)\`.
- **\`DatabaseMetaData\`** (\`conn.getMetaData()\`) décrit le **SGBD et le schéma** : \`getDatabaseProductName()\`, \`getDatabaseProductVersion()\`, \`getDriverName()\`, \`getTables(...)\`, \`getColumns(...)\`.
- Application directe dans le module : construire dynamiquement les **en-têtes d’un \`JTable\` Swing** (Élément 3) à partir de n’importe quelle requête \`SELECT\`.

## Utiliser ResultSetMetaData et DatabaseMetaData

\`\`\`java
try (Connection cn = Connexion.getConnexion()) {
    // 1. Métadonnées de la base et du pilote
    DatabaseMetaData dbMeta = cn.getMetaData();
    System.out.println("SGBD   : " + dbMeta.getDatabaseProductName() + " " + dbMeta.getDatabaseProductVersion());
    System.out.println("Driver : " + dbMeta.getDriverName());

    // 2. Métadonnées d'une requête SELECT
    try (Statement st = cn.createStatement();
         ResultSet rs = st.executeQuery("SELECT idEtudiant, nom, cne, apogee FROM ETUDIANT")) {

        ResultSetMetaData rsMeta = rs.getMetaData();
        int nbCols = rsMeta.getColumnCount();
        for (int i = 1; i <= nbCols; i++) {   // indices 1..nbCols !
            System.out.println(i + ". " + rsMeta.getColumnLabel(i)
                + " (" + rsMeta.getColumnTypeName(i) + ")");
        }
    }
}
\`\`\`

## Comparatif des deux interfaces

| Interface | Obtenue via | Méthodes principales | Usage concret |
|---|---|---|---|
| **\`ResultSetMetaData\`** | \`rs.getMetaData()\` | \`getColumnCount()\`, \`getColumnLabel(i)\`, \`getColumnTypeName(i)\` | Générer les colonnes d’un \`DefaultTableModel\` / export CSV |
| **\`DatabaseMetaData\`** | \`conn.getMetaData()\` | \`getDatabaseProductName()\`, \`getDriverName()\`, \`getTables(...)\` | Vérifier si une table/colonne existe (ex. migration TD 4) |

:::exam À retenir pour l’examen
- Comme pour \`ResultSet\`, les colonnes de \`ResultSetMetaData\` sont numérotées de **\`1\` à \`getColumnCount()\`**.
- \`getColumnLabel(i)\` renvoie l’**alias SQL** (\`AS nomFiliere\`), tandis que \`getColumnName(i)\` renvoie le nom brut de la colonne en table.
:::

:::astuce Lien avec TD 4 Partie 2
Dans le corrigé officiel du TD 4, \`BaseDeDonnees.preparerPartie2()\` utilise les métadonnées (ou \`INFORMATION_SCHEMA\`) pour vérifier si la colonne \`Login\` existe déjà avant d’exécuter \`ALTER TABLE\`.
:::`,
      examples: [
        {
          id: 'ch5-metadata-demo',
          title: 'Affichage tabulaire générique piloté par ResultSetMetaData',
          code: `import java.util.List;

public class Main {
    record ColonneMeta(String label, String typeSql) {}

    static class MiniMetaData {
        final List<ColonneMeta> colonnes;
        MiniMetaData(List<ColonneMeta> colonnes) { this.colonnes = colonnes; }
        int getColumnCount() { return colonnes.size(); }
        String getColumnLabel(int i) { return colonnes.get(i - 1).label(); }
        String getColumnTypeName(int i) { return colonnes.get(i - 1).typeSql(); }
    }

    static void afficherTableau(MiniMetaData meta, List<List<String>> lignes) {
        StringBuilder header = new StringBuilder();
        for (int i = 1; i <= meta.getColumnCount(); i++) {
            if (i > 1) header.append(" | ");
            header.append(meta.getColumnLabel(i)).append("[").append(meta.getColumnTypeName(i)).append("]");
        }
        System.out.println(header);
        for (List<String> ligne : lignes) {
            System.out.println(String.join(" | ", ligne));
        }
    }

    public static void main(String[] args) {
        System.out.println("DatabaseMetaData -> SGBD: MySQL 8.0 | Driver: MySQL Connector/J");
        MiniMetaData meta = new MiniMetaData(List.of(
            new ColonneMeta("idEtudiant", "INT"),
            new ColonneMeta("nom", "VARCHAR"),
            new ColonneMeta("nomFiliere", "VARCHAR")
        ));
        List<List<String>> donnees = List.of(
            List.of("1", "Benali", "IIDL"),
            List.of("2", "Alami", "SMI")
        );
        afficherTableau(meta, donnees);
    }
}
`,
          expected: `DatabaseMetaData -> SGBD: MySQL 8.0 | Driver: MySQL Connector/J
idEtudiant[INT] | nom[VARCHAR] | nomFiliere[VARCHAR]
1 | Benali | IIDL
2 | Alami | SMI
`,
          note: 'Grâce à `ResultSetMetaData` (boucle `1..getColumnCount()`), la méthode `afficherTableau` fonctionne pour n’importe quelle requête `SELECT` sans connaître les colonnes à l’avance.'
        }
      ]
    },
    {
      id: 'ch5-td-examen',
      title: 'TD 3, TD 4 et Examen StoreDB : CRUD JDBC complet',
      content: `## L'essentiel

:::enonce Série N° 3 (TD 3), Gestion Universitaire avec MySQL & JDBC
Application Java orientée objet connectée à la base de données MySQL \`DBFSTetouan\` via JDBC, avec interface textuelle par menus \`switch\`.

### Modèle objet et base \`DBFSTetouan\`
Modéliser la hiérarchie \`Personne\` (abstraite : \`id\`, \`nom\`, \`prenom\`, \`email\`) → \`Etudiant\` (\`cne\`, \`apogee\`), \`Professeur\` (\`specialite\`), \`Administrateur\`, ainsi que les entités \`Departement\`, \`Service\`, \`Filiere\`, \`Module\` et \`Note\`.

### Classe de connexion et CRUD JDBC
Développer la classe \`Connexion\` et les classes de gestion (\`GestionEtudiant\`, \`GestionProfesseur\`, \`GestionDepartement\`…) assurant les 5 opérations : \`ajouter\`, \`modifier\`, \`supprimer\`, \`rechercher\` et \`afficher\` via \`PreparedStatement\` et \`ResultSet\`.
:::

:::enonce Examen Normale 2026 : Partie JDBC StoreDB (Q1, Q3–Q5)
Extrait JDBC du problème *Gestion de Store* (sujet complet dans le Chapitre 8).

### Question 1 : Connexion à StoreDB (2 pts)
Écrire la classe \`ConnexionBD\` permettant de se connecter à la base MySQL \`StoreDB\`.

### Question 3 : Ajout de produit (3 pts)
Écrire \`addproduct()\` : valider les champs, insérer dans \`Produit\` avec \`PreparedStatement\`, confirmer et annuler (\`rollback()\`) en cas d'erreur.

### Question 4 : Chargement avec jointure (2 pts)
Écrire \`loadproduct()\` : récupérer tous les produits avec \`INNER JOIN Categorie\` pour afficher \`NomCat\` au lieu de \`RefCategorie\`.

### Question 5 : Import Excel (2 pts)
Écrire \`importproducts()\` : lire \`listprd.xls\` (\`NomPrd \\t Prix \\t RefCategorie\`) et insérer les produits en base.
:::

## Corrigé type : Examen Normale 2026 (Q1, Q3, Q4)

\`\`\`java
// Q1 : ConnexionBD
public class ConnexionBD {
    private static final String URL = "jdbc:mysql://localhost:3306/StoreDB?serverTimezone=UTC";
    private static final String USER = "root";
    private static final String PASSWORD = "";

    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(URL, USER, PASSWORD);
    }
}

// Q3 : Insertion d'un produit avec validation et transaction
public void addproduct(String nom, double prix, int refCat) throws SQLException {
    if (nom == null || nom.isBlank() || prix <= 0) {
        throw new IllegalArgumentException("Champs produit invalides");
    }
    String sql = "INSERT INTO Produit(NomPrd, Prix, RefCategorie) VALUES(?,?,?)";
    try (Connection cn = ConnexionBD.getConnection()) {
        cn.setAutoCommit(false);
        try (PreparedStatement ps = cn.prepareStatement(sql)) {
            ps.setString(1, nom.trim());
            ps.setDouble(2, prix);
            ps.setInt(3, refCat);
            ps.executeUpdate();
            cn.commit();
        } catch (SQLException e) {
            cn.rollback();
            throw e;
        } finally {
            cn.setAutoCommit(true);
        }
    }
}

// Q4 : Chargement avec nom de catégorie (INNER JOIN)
String sqlLoad = "SELECT p.IdPrd, p.NomPrd, p.Prix, c.NomCat "
               + "FROM Produit p INNER JOIN Categorie c ON p.RefCategorie = c.IdCat";
\`\`\`

:::exam Points qui rapportent des points au barème
1. **Toujours \`PreparedStatement\`** avec \`?\` pour \`INSERT\` / \`UPDATE\` / \`DELETE\` / \`SELECT WHERE\`.
2. **Validation avant requête** (\`nom.isBlank()\`, note dans \`[0, 20]\`, \`prix > 0\`).
3. **\`try-with-resources\`** sur \`Connection\`, \`PreparedStatement\` et \`ResultSet\`.
4. **Jointure explicite** (\`INNER JOIN Categorie\` ou \`LEFT JOIN FILIERE\`) pour afficher le libellé au lieu de la clé étrangère.
:::

:::source Énoncé officiel · TD 3 Java & Examen Normale 2026
- assets/java/tds/td3-java.webp | Énoncé officiel TD N°3 Java (CRUD JDBC)
- assets/java/tds/exam-normale-2026-p1.webp | Examen Session Normale Java 2026 (p. 1)
:::`,
      examples: [
        {
          id: 'ch5-td-examen-demo',
          title: 'Simulation complète StoreDB (Q1/Q3/Q4/Q5) + GestionEtudiant CRUD (TD 3/TD 4)',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class Main {
    record Produit(int id, String nom, double prix, int refCat) {}

    static class MiniStoreDB {
        private final Map<Integer, String> categories = new LinkedHashMap<>();
        private final List<Produit> produits = new ArrayList<>();
        private int seq = 1;

        MiniStoreDB() {
            categories.put(1, "Informatique");
            categories.put(2, "Accessoires");
        }

        boolean addProduct(String nom, double prix, int refCat) {
            if (nom == null || nom.isBlank() || prix <= 0 || !categories.containsKey(refCat)) {
                System.out.println("ROLLBACK addProduct : données invalides (" + nom + ")");
                return false;
            }
            produits.add(new Produit(seq++, nom.trim(), prix, refCat));
            System.out.println("COMMIT addProduct : " + nom.trim());
            return true;
        }

        int importProducts(String contenuTabule) {
            int nb = 0;
            for (String ligne : contenuTabule.split("\\n")) {
                if (ligne.isBlank()) continue;
                String[] c = ligne.split("\\t");
                if (addProduct(c[0], Double.parseDouble(c[1]), Integer.parseInt(c[2]))) nb++;
            }
            return nb;
        }

        void loadProducts() {
            System.out.println("--- JTable Produits (JOIN Categorie) ---");
            for (Produit p : produits) {
                String nomCat = categories.get(p.refCat());
                System.out.printf(Locale.ROOT, "  #%d | %s | %.2f DH | Catégorie=%s%n",
                    p.id(), p.nom(), p.prix(), nomCat);
            }
        }
    }

    public static void main(String[] args) {
        MiniStoreDB db = new MiniStoreDB();
        db.addProduct("PC Portable", 7500.0, 1);
        db.addProduct("", 100.0, 1); // rejeté -> rollback

        String fichierXls = "Clavier\\t220.0\\t2\\nSouris\\t110.0\\t2\\n";
        int importes = db.importProducts(fichierXls);
        System.out.println("Importation terminée : " + importes + " produits ajoutés.");
        db.loadProducts();
    }
}
`,
          expected: `COMMIT addProduct : PC Portable
ROLLBACK addProduct : données invalides ()
COMMIT addProduct : Clavier
COMMIT addProduct : Souris
Importation terminée : 2 produits ajoutés.
--- JTable Produits (JOIN Categorie) ---
  #1 | PC Portable | 7500.00 DH | Catégorie=Informatique
  #2 | Clavier | 220.00 DH | Catégorie=Accessoires
  #3 | Souris | 110.00 DH | Catégorie=Accessoires
`,
          note: 'Cette simulation exécutable couvre les méthodes `addproduct()`, `importproducts()` (format tabulé `\\t`) et `loadproduct()` (avec jointure sur `Categorie`) de l’Examen Normale 2026.'
        }
      ]
    }
  ]
});
