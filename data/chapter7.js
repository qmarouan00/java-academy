window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch7',
  number: 7,
  title: 'Accès aux Bases de Données avec JDBC',
  duration: '3 h 30',
  description: 'Maîtriser l’accès aux bases de données relationnelles depuis Java avec JDBC : architecture et pilotes, connexion, requêtes préparées contre l’injection SQL, CRUD, transactions ACID et organisation en couches DAO/Service avec un pool de connexions HikariCP.',
  topics: [
    {
      id: 'ch7-architecture',
      title: 'Architecture JDBC et pilotes de bases de données',
      content: `## Qu’est-ce que JDBC ?

**JDBC** (*Java Database Connectivity*) est l’API standard de Java pour accéder aux bases de données relationnelles. Elle définit un ensemble d’**interfaces** (\`java.sql\`, \`javax.sql\`) ; chaque éditeur de SGBD fournit un **pilote** (*driver*) JDBC qui les implémente. Le code applicatif ne dépend que de l’API, pas du SGBD.

\`\`\`diagram
  Application Java
        │  (uniquement java.sql / javax.sql)
        ▼
  ┌────────────────┐
  │  JDBC API      │  Connection, Statement, PreparedStatement,
  │  (interfaces)  │  ResultSet, DriverManager, DataSource...
  └───────┬────────┘
          │  implémenté par
          ▼
  ┌────────────────┐
  │  Pilote JDBC   │  ex. mysql-connector-j / postgresql / h2
  └───────┬────────┘
          ▼  protocole réseau ou appel natif
  ┌────────────────┐
  │  SGBD          │  MySQL, PostgreSQL, Oracle, H2, SQLite...
  └────────────────┘
\`\`\`

## Les quatre types de pilotes JDBC

| Type | Nom | Fonctionnement | Avantages | Inconvénients |
|---|---|---|---|---|
| **1** | Pont JDBC-ODBC | Traduit les appels JDBC en ODBC, puis en pilote natif | Installation simple (historique) | Couche supplémentaire, lent, **supprimé du JDK (JDK 8)** ; ne plus utiliser |
| **2** | API native | Traduit JDBC en appels à l’API native du SGBD (C/C++) | Plus rapide que le type 1 | Bibliothèque native à installer sur chaque poste, non portable |
| **3** | Protocole réseau (middleware) | Traduit JDBC en protocole propriétaire d’un serveur intermédiaire | Architecture 3 tiers, pas de code natif client | Serveur middleware supplémentaire |
| **4** | **Pur Java** (*thin driver*) | Implémente le protocole du SGBD directement en Java | **Portable**, aucune bibliothèque native, généralement le plus rapide | Dépend du pilote de l’éditeur |

:::exam Historique à connaître
Le pont **JDBC-ODBC** (type 1) était fourni avec le JDK (\`sun.jdbc.odbc.JdbcOdbcDriver\`) mais il a été **supprimé dans JDK 8**. Aujourd’hui, on utilise quasi exclusivement des pilotes **type 4** : \`com.mysql.cj.jdbc.Driver\` (MySQL Connector/J), \`org.postgresql.Driver\` (PostgreSQL JDBC), \`org.h2.Driver\` (H2), \`org.sqlite.JDBC\` (SQLite).
:::

## Pilotes courants et format des URL JDBC

Une URL JDBC a la forme **\`jdbc:<sous-protocole>:<sous-nom>\`** :

- \`jdbc:\` : identifiant du protocole JDBC ;
- \`<sous-protocole>\` : nom du SGBD / pilote (\`mysql\`, \`postgresql\`, \`h2\`, \`sqlite\`, \`oracle\`) ;
- \`<sous-nom>\` : localisation de la base (hôte, port, nom de base, chemin, options).

| SGBD | Pilote (type 4) | URL typique | Dépendance Maven |
|---|---|---|---|
| MySQL | \`com.mysql.cj.jdbc.Driver\` | \`jdbc:mysql://localhost:3306/gestion?useSSL=false\` | \`com.mysql:mysql-connector-j\` |
| PostgreSQL | \`org.postgresql.Driver\` | \`jdbc:postgresql://localhost:5432/scolarite\` | \`org.postgresql:postgresql\` |
| H2 (mémoire) | \`org.h2.Driver\` | \`jdbc:h2:mem:test;DB_CLOSE_DELAY=-1\` | \`com.h2database:h2\` |
| H2 (fichier) | \`org.h2.Driver\` | \`jdbc:h2:./data/scolarite\` | \`com.h2database:h2\` |
| SQLite | \`org.sqlite.JDBC\` | \`jdbc:sqlite:/data/app.db\` | \`org.xerial:sqlite-jdbc\` |

\`\`\`xml
<!-- pom.xml : pilote MySQL -->
<dependency>
    <groupId>com.mysql</groupId>
    <artifactId>mysql-connector-j</artifactId>
    <version>8.4.0</version>
</dependency>

<!-- pom.xml : pilote PostgreSQL -->
<dependency>
    <groupId>org.postgresql</groupId>
    <artifactId>postgresql</artifactId>
    <version>42.7.3</version>
</dependency>
\`\`\`

Le pilote doit être sur le **classpath** (dépendance Maven) ; sans lui, \`DriverManager.getConnection\` lève \`SQLException: No suitable driver found for jdbc:...\`. Depuis MySQL Connector/J 8, le pilote est \`com.mysql.cj.jdbc.Driver\` (l’ancien \`com.mysql.jdbc.Driver\` est obsolète). L’option \`useSSL=false\` est fréquente en développement ; en production, TLS est recommandé.

## \`DriverManager\` vs \`DataSource\`

| Critère | \`DriverManager\` | \`DataSource\` (\`javax.sql\`) |
|---|---|---|
| Obtention d’une connexion | \`DriverManager.getConnection(url, user, pwd)\` | \`ds.getConnection()\` |
| Localisation | URL et identifiants **codés en dur** dans le code | Configuration externe (JNDI, pool, fichier) |
| Pooling | **Non** : nouvelle connexion physique à chaque appel | **Oui** : compatible avec les pools (HikariCP, etc.) |
| Chargement du pilote | ServiceLoader automatique (JDBC 4) ou \`Class.forName\` (legacy) | Géré par le pool |
| Usage | Apprentissage, petits outils, tests | **Standard en entreprise** (via un pool) |

\`\`\`java
// Legacy (avant JDBC 4) — encore présent dans certains tutoriels
Class.forName("com.mysql.cj.jdbc.Driver");
// Depuis JDBC 4, le chargement est automatique via META-INF/services/java.sql.Driver
\`\`\`

## Le flux d’exécution JDBC

\`\`\`diagram
 DriverManager / DataSource
        │ getConnection()
        ▼
 ┌────────────┐  createStatement() / prepareStatement()
 │ Connection │──────────────────────────────────────────┐
 └────────────┘                                          ▼
                                              ┌──────────────────────┐
                                              │ Statement / Prepared │
                                              │ executeQuery(sql)    │──▶ ResultSet (SELECT)
                                              │ executeUpdate(sql)   │──▶ int (lignes modifiées)
                                              └──────────────────────┘
\`\`\`

| Interface | Rôle |
|---|---|
| \`DriverManager\` | Gère les pilotes enregistrés et fabrique des \`Connection\` à partir d’une URL |
| \`Driver\` | Implémentation du pilote (généralement utilisée de façon transparente) |
| \`Connection\` | Session avec la base : création de statements, transactions, métadonnées |
| \`Statement\` | Exécute une requête SQL statique |
| \`PreparedStatement\` | Requête précompilée avec des paramètres \`?\` (à privilégier) |
| \`CallableStatement\` | Appelle des procédures stockées |
| \`ResultSet\` | Curseur sur les lignes renvoyées par un \`SELECT\` |
| \`SQLException\` | Exception (vérifiée) signalant toute erreur JDBC |

:::astuce Pour l’examen
- Toute méthode JDBC lève \`SQLException\` (**exception vérifiée**) : \`try/catch\` ou \`throws\` obligatoire.
- \`jdbc:mysql://localhost:3306/gestion\` → sous-protocole \`mysql\`, hôte \`localhost\`, port \`3306\`, base \`gestion\`.
- \`jdbc:h2:mem:test\` est une base H2 **en mémoire**, idéale pour les tests car aucune installation n’est requise.
- Un \`Driver\` JDBC 4 est découvert automatiquement par le \`ServiceLoader\` à partir du fichier \`META-INF/services/java.sql.Driver\` contenu dans le JAR du pilote.
:::`,
      examples: [
        {
          id: 'ch7-architecture-demo',
          title: 'Analyser une URL JDBC et choisir le pilote (simulation)',
          code: `import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    record JdbcUrl(String sousProtocole, String hote, int port, String base, String options, String pilote) {}

    static final Map<String, String> PILOTES = new LinkedHashMap<>();
    static {
        PILOTES.put("mysql", "com.mysql.cj.jdbc.Driver");
        PILOTES.put("postgresql", "org.postgresql.Driver");
        PILOTES.put("h2", "org.h2.Driver");
        PILOTES.put("sqlite", "org.sqlite.JDBC");
    }

    static JdbcUrl analyser(String url) {
        if (!url.startsWith("jdbc:")) {
            throw new IllegalArgumentException("préfixe jdbc: manquant");
        }
        String reste = url.substring(5);
        int sep = reste.indexOf(':');
        if (sep <= 0) {
            throw new IllegalArgumentException("sous-protocole manquant");
        }
        String sousProtocole = reste.substring(0, sep);
        String sousNom = reste.substring(sep + 1);

        String options = "";
        int interrogation = sousNom.indexOf('?');
        if (interrogation >= 0) {
            options = sousNom.substring(interrogation + 1);
            sousNom = sousNom.substring(0, interrogation);
        }

        String hote = "(local)";
        int port = -1;
        String base = sousNom;
        if (sousNom.startsWith("//")) {
            String reseau = sousNom.substring(2);
            int slash = reseau.indexOf('/');
            String hotePort = slash >= 0 ? reseau.substring(0, slash) : reseau;
            base = slash >= 0 ? reseau.substring(slash + 1) : "";
            int deuxPoints = hotePort.indexOf(':');
            if (deuxPoints >= 0) {
                hote = hotePort.substring(0, deuxPoints);
                port = Integer.parseInt(hotePort.substring(deuxPoints + 1));
            } else {
                hote = hotePort;
            }
        }
        String pilote = PILOTES.getOrDefault(sousProtocole, "pilote inconnu");
        return new JdbcUrl(sousProtocole, hote, port, base, options, pilote);
    }

    public static void main(String[] args) {
        String[] urls = {
            "jdbc:mysql://localhost:3306/gestion?useSSL=false",
            "jdbc:postgresql://localhost:5432/scolarite",
            "jdbc:h2:mem:test",
            "jdbc:sqlite:/data/app.db"
        };
        for (String url : urls) {
            JdbcUrl u = analyser(url);
            System.out.println("URL : " + url);
            System.out.println("  sous-protocole=" + u.sousProtocole()
                    + " hote=" + u.hote()
                    + " port=" + u.port()
                    + " base=" + u.base()
                    + " options=" + (u.options().isEmpty() ? "(aucune)" : u.options()));
            System.out.println("  pilote=" + u.pilote());
        }
        try {
            analyser("mysql://localhost/gestion");
        } catch (IllegalArgumentException e) {
            System.out.println("URL rejetée : " + e.getMessage());
        }
    }
}
`,
          expected: `URL : jdbc:mysql://localhost:3306/gestion?useSSL=false
  sous-protocole=mysql hote=localhost port=3306 base=gestion options=useSSL=false
  pilote=com.mysql.cj.jdbc.Driver
URL : jdbc:postgresql://localhost:5432/scolarite
  sous-protocole=postgresql hote=localhost port=5432 base=scolarite options=(aucune)
  pilote=org.postgresql.Driver
URL : jdbc:h2:mem:test
  sous-protocole=h2 hote=(local) port=-1 base=mem:test options=(aucune)
  pilote=org.h2.Driver
URL : jdbc:sqlite:/data/app.db
  sous-protocole=sqlite hote=(local) port=-1 base=/data/app.db options=(aucune)
  pilote=org.sqlite.JDBC
URL rejetée : préfixe jdbc: manquant
`,
          note: 'Ce programme simule la partie « analyse d’URL » d’un pilote JDBC : sous-protocole, hôte, port, base et options sont extraits, puis le registre associe le pilote type 4 attendu. Une URL sans préfixe `jdbc:` est rejetée par une exception non vérifiée.'
        }
      ]
    },
    {
      id: 'ch7-connexion',
      title: 'Se connecter et exécuter des requêtes : DriverManager, Connection, Statement, ResultSet',
      content: `## Obtenir une connexion

\`DriverManager.getConnection\` ouvre une **session** avec la base et renvoie un objet \`Connection\` :

\`\`\`java
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

public class ExempleConnexion {
    public static void main(String[] args) {
        String url = "jdbc:mysql://localhost:3306/gestion";
        try (Connection cn = DriverManager.getConnection(url, "app", "secret")) {
            System.out.println("Connecté : " + cn.getMetaData().getDatabaseProductName());
        } catch (SQLException e) {
            System.err.println("Échec de connexion : " + e.getMessage()
                    + " (SQLState=" + e.getSQLState() + ", code=" + e.getErrorCode() + ")");
        }
    }
}
\`\`\`

\`DriverManager\` choisit le pilote enregistré dont l’URL accepte le préfixe \`jdbc:<sous-protocole>:\`. Il lève \`SQLException\` si aucun pilote ne correspond, si l’hôte est injoignable ou si les identifiants sont refusés.

## \`Connection\` : la session

| Méthode | Rôle |
|---|---|
| \`createStatement()\` | Crée un \`Statement\` pour du SQL statique |
| \`prepareStatement(sql)\` | Crée un \`PreparedStatement\` précompilé avec des \`?\` |
| \`prepareCall(sql)\` | Crée un \`CallableStatement\` pour une procédure stockée |
| \`setAutoCommit(false)\` | Démarre le mode transactionnel manuel |
| \`commit()\` / \`rollback()\` | Valide / annule la transaction courante |
| \`setSavepoint()\` / \`rollback(sp)\` | Point de reprise intermédiaire |
| \`setTransactionIsolation(level)\` | Niveau d’isolation (\`Connection.TRANSACTION_*\`) |
| \`getMetaData()\` | Métadonnées : produit, version, tables, colonnes |
| \`setReadOnly(true)\` | Indique une session en lecture seule |
| \`close()\` | Ferme la session et libère les ressources |
| \`isClosed()\` / \`isValid(timeout)\` | État de la connexion |

## \`Statement\` : exécuter du SQL

| Méthode | Résultat | Usage |
|---|---|---|
| \`executeQuery(String sql)\` | \`ResultSet\` | \`SELECT\` uniquement |
| \`executeUpdate(String sql)\` | \`int\` (nombre de lignes affectées) | \`INSERT\`, \`UPDATE\`, \`DELETE\`, DDL |
| \`execute(String sql)\` | \`boolean\` (vrai si un \`ResultSet\` est disponible) | SQL dynamique/inconnu |
| \`getUpdateCount()\` | \`int\` | Après \`execute\` |
| \`getResultSet()\` | \`ResultSet\` | Après \`execute\` |
| \`addBatch(sql)\` / \`executeBatch()\` | \`int[]\` | Exécution groupée |
| \`setMaxRows(n)\` / \`setQueryTimeout(s)\` | — | Limites de sécurité |

\`\`\`java
try (Connection cn = DriverManager.getConnection(url, user, pwd);
     Statement st = cn.createStatement()) {

    int creees = st.executeUpdate(
        "CREATE TABLE IF NOT EXISTS etudiants (" +
        "  id INT PRIMARY KEY, nom VARCHAR(50) NOT NULL, moyenne DOUBLE)");

    int inserees = st.executeUpdate(
        "INSERT INTO etudiants (id, nom, moyenne) VALUES (1, 'Amina', 16.5), (2, 'Youssef', 12.0)");

    try (ResultSet rs = st.executeQuery("SELECT id, nom, moyenne FROM etudiants ORDER BY id")) {
        while (rs.next()) {
            int id = rs.getInt("id");
            String nom = rs.getString(2);          // accès par indice (1-based)
            double moyenne = rs.getDouble("moyenne");
            System.out.println(id + " | " + nom + " | " + moyenne);
        }
    }
}
\`\`\`

## \`ResultSet\` : un curseur ligne par ligne

Un \`ResultSet\` est un **curseur** positionné **avant la première ligne**. \`next()\` avance d’une ligne et renvoie \`false\` quand il n’y a plus de résultat. La boucle idiomatique est donc :

\`\`\`java
while (rs.next()) {
    // traiter la ligne courante
}
\`\`\`

| Méthode | Rôle |
|---|---|
| \`next()\` | Avance d’une ligne ; \`false\` à la fin |
| \`previous()\`, \`first()\`, \`last()\`, \`beforeFirst()\`, \`afterLast()\`, \`absolute(n)\`, \`relative(n)\` | Déplacements (nécessitent un \`ResultSet\` **scrollable**) |
| \`getInt(int)\` / \`getInt(String)\` | Colonne par **indice (1-based)** ou par **nom** |
| \`getString\`, \`getDouble\`, \`getLong\`, \`getBoolean\`, \`getDate\`, \`getTimestamp\`, \`getObject\` | Typage selon la colonne |
| \`wasNull()\` | Vrai si la **dernière** colonne lue était \`SQL NULL\` |
| \`findColumn(String)\` | Indice d’une colonne à partir de son nom |
| \`getMetaData()\` | Noms, types et nombre de colonnes |
| \`close()\` | Libère le curseur |

:::exam Indices et NULL
- Les indices de colonnes commencent à **1**, pas à 0 : \`rs.getString(1)\` lit la première colonne.
- \`getInt\` sur une colonne \`NULL\` renvoie **0** : impossible de distinguer \`0\` de \`NULL\` sans appeler \`wasNull()\` **juste après** la lecture. Pour un objet nullable, préférez \`getObject\` et testez \`null\`.
- \`getString\` convertit la plupart des types en texte ; \`getObject\` renvoie le type Java naturel.
- Le \`ResultSet\` dépend du \`Statement\` : fermer le statement ferme aussi ses résultats.
:::

## Fermeture des ressources

Les ressources JDBC doivent être fermées **dans l’ordre inverse** de leur ouverture : \`ResultSet\` → \`Statement\` → \`Connection\`. Le \`try-with-resources\` le fait automatiquement, même en cas d’exception.

\`\`\`java
// Mauvais : fuite de ressources si une exception survient
Connection cn = DriverManager.getConnection(url, user, pwd);
Statement st = cn.createStatement();
ResultSet rs = st.executeQuery("SELECT * FROM etudiants");
// ... rs.close(); st.close(); cn.close(); oubliés ou non exécutés

// Bon : fermeture garantie, ordre inverse automatique
try (Connection cn = DriverManager.getConnection(url, user, pwd);
     Statement st = cn.createStatement();
     ResultSet rs = st.executeQuery("SELECT * FROM etudiants")) {
    while (rs.next()) { /* ... */ }
}
\`\`\`

Toutes ces classes implémentent \`AutoCloseable\`. Une connexion non fermée reste mobilisée côté serveur et dans le pool ; c’est une cause classique d’épuisement de pool.

## Test rapide avec H2 en mémoire

\`\`\`java
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

public class TestH2 {
    public static void main(String[] args) throws Exception {
        try (Connection cn = DriverManager.getConnection("jdbc:h2:mem:test", "sa", "");
             Statement st = cn.createStatement()) {

            st.executeUpdate("CREATE TABLE etudiants (id INT PRIMARY KEY, nom VARCHAR(50))");
            st.executeUpdate("INSERT INTO etudiants VALUES (1, 'Amina'), (2, 'Youssef')");

            try (ResultSet rs = st.executeQuery("SELECT id, nom FROM etudiants ORDER BY id")) {
                while (rs.next()) {
                    System.out.println(rs.getInt(1) + " : " + rs.getString(2));
                }
            }
        }
    }
}
\`\`\`

H2 (\`jdbc:h2:mem:test\`) ne nécessite aucun serveur : la base vit en mémoire tant qu’une connexion l’utilise (ajoutez \`DB_CLOSE_DELAY=-1\` pour la conserver après la dernière connexion). C’est l’outil idéal pour les tests d’intégration JDBC.

:::piege \`Class.forName\` et JDBC 4
Depuis JDBC 4 (Java 6), le pilote présent sur le classpath est chargé automatiquement via \`ServiceLoader\`. \`Class.forName("com.mysql.cj.jdbc.Driver")\` reste valide mais n’est plus nécessaire ; il lève \`ClassNotFoundException\` si le JAR du pilote est absent.
:::

:::astuce Ordre des opérations
\`getConnection\` → \`createStatement\`/\`prepareStatement\` → \`executeQuery\`/\`executeUpdate\` → parcours \`ResultSet\` → fermeture inverse. Un \`Statement\` peut être réutilisé pour plusieurs requêtes, mais un \`ResultSet\` est invalidé par la requête suivante exécutée sur le même statement.
:::`,
      examples: [
        {
          id: 'ch7-connexion-demo',
          title: 'Simulation fidèle de Connection, Statement et ResultSet',
          code: `public class Main {
    static class SimResultSet implements AutoCloseable {
        private final String[] colonnes;
        private final Object[][] lignes;
        private int curseur = -1;

        SimResultSet(String[] colonnes, Object[][] lignes) {
            this.colonnes = colonnes;
            this.lignes = lignes;
        }

        boolean next() {
            curseur++;
            return curseur < lignes.length;
        }

        private int index(String label) {
            for (int i = 0; i < colonnes.length; i++) {
                if (colonnes[i].equalsIgnoreCase(label)) return i;
            }
            throw new IllegalArgumentException("Colonne inconnue : " + label);
        }

        private Object valeur(int colonne) {
            if (curseur < 0 || curseur >= lignes.length) {
                throw new IllegalStateException("Curseur hors des lignes");
            }
            return lignes[curseur][colonne - 1];
        }

        int getInt(int colonne) { return (Integer) valeur(colonne); }
        int getInt(String label) { return getInt(index(label) + 1); }
        String getString(int colonne) { return (String) valeur(colonne); }
        String getString(String label) { return getString(index(label) + 1); }
        double getDouble(String label) { return (Double) valeur(index(label) + 1); }

        @Override
        public void close() { System.out.println("  ResultSet.close()"); }
    }

    static class SimStatement implements AutoCloseable {
        private final SimConnection connexion;
        SimStatement(SimConnection connexion) { this.connexion = connexion; }

        SimResultSet executeQuery(String sql) {
            System.out.println("  exécution : " + sql);
            return connexion.executerSelect(sql);
        }

        @Override
        public void close() { System.out.println("  Statement.close()"); }
    }

    static class SimConnection implements AutoCloseable {
        SimConnection(String url) { System.out.println("Connexion ouverte : " + url); }

        SimStatement createStatement() { return new SimStatement(this); }

        SimResultSet executerSelect(String sql) {
            if (!sql.toUpperCase().contains("FROM ETUDIANTS")) {
                throw new IllegalArgumentException("Table inconnue");
            }
            return new SimResultSet(
                    new String[] {"id", "nom", "moyenne"},
                    new Object[][] {
                        {1, "Amina", 16.5},
                        {2, "Youssef", 12.0},
                        {3, "Salma", 18.25}
                    });
        }

        @Override
        public void close() { System.out.println("  Connection.close()"); }
    }

    public static void main(String[] args) {
        String sql = "SELECT id, nom, moyenne FROM etudiants ORDER BY id";
        try (SimConnection cn = new SimConnection("jdbc:sim:mem:scolarite");
             SimStatement st = cn.createStatement();
             SimResultSet rs = st.executeQuery(sql)) {

            System.out.println("ID | NOM     | MOYENNE");
            int nombre = 0;
            while (rs.next()) {
                nombre++;
                System.out.println(rs.getInt("id") + "  | "
                        + String.format("%-8s", rs.getString(2)) + " | "
                        + rs.getDouble("moyenne"));
            }
            System.out.println("Lignes lues : " + nombre);
        }
    }
}
`,
          expected: `Connexion ouverte : jdbc:sim:mem:scolarite
  exécution : SELECT id, nom, moyenne FROM etudiants ORDER BY id
ID | NOM     | MOYENNE
1  | Amina    | 16.5
2  | Youssef  | 12.0
3  | Salma    | 18.25
Lignes lues : 3
  ResultSet.close()
  Statement.close()
  Connection.close()
`,
          note: 'La simulation reproduit le contrat essentiel : `next()` positionne le curseur, `getInt`/`getString`/`getDouble` lisent par nom ou par indice 1-based, et le `try-with-resources` ferme dans l’ordre inverse `ResultSet` → `Statement` → `Connection`.'
        }
      ]
    },
    {
      id: 'ch7-prepared',
      title: 'Statement vs PreparedStatement et injection SQL',
      content: `## L’injection SQL

L’**injection SQL** consiste à insérer du code SQL dans une requête via une entrée utilisateur mal validée. Si l’application **concatène** la saisie dans la chaîne SQL, l’attaquant peut modifier la structure de la requête.

\`\`\`java
// DANGEREUX : concaténation directe
String sql = "SELECT id, login, role FROM utilisateurs WHERE login = '" + saisie + "'";
Statement st = cn.createStatement();
ResultSet rs = st.executeQuery(sql);
\`\`\`

| Saisie | Requête obtenue | Effet |
|---|---|---|
| \`salma\` | \`... WHERE login = 'salma'\` | Comportement attendu |
| \`' OR '1'='1\` | \`... WHERE login = '' OR '1'='1'\` | La condition est **toujours vraie** → toutes les lignes fuient |
| \`admin' --\` | \`... WHERE login = 'admin' --'\` | Le \`--\` commente la fin de la requête (fin de ligne en SQL) |
| \`'; DROP TABLE utilisateurs; --\` | Deux instructions | **Suppression de table** si le pilote autorise les requêtes multiples (\`allowMultiQueries=true\` sur MySQL) |

\`' OR '1'='1\` est l’exemple canonique : la chaîne saisie ferme la citation, ajoute une disjonction toujours vraie, puis rétablit une citation pour que la syntaxe reste valide.

## \`PreparedStatement\` : des paramètres, pas du texte

\`\`\`java
String sql = "SELECT id, login, role FROM utilisateurs WHERE login = ? AND actif = ?";
try (PreparedStatement ps = cn.prepareStatement(sql)) {
    ps.setString(1, saisie);   // la valeur est transmise comme DONNÉE
    ps.setInt(2, 1);
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
            System.out.println(rs.getString("login"));
        }
    }
}
\`\`\`

Le pilote envoie la requête **précompilée** avec des marqueurs \`?\`, puis les valeurs séparément. La base ne **reparse** jamais la valeur comme du SQL : \`' OR '1'='1\` reste une simple chaîne de caractères, comparée littéralement à la colonne \`login\`.

| Setter | Type Java |
|---|---|
| \`setString(int, String)\` | \`String\`, \`CHAR\`, \`VARCHAR\` |
| \`setInt\`, \`setLong\`, \`setShort\`, \`setByte\` | entiers |
| \`setDouble\`, \`setFloat\`, \`setBigDecimal\` | décimaux |
| \`setBoolean\` | \`BOOLEAN\` |
| \`setDate\`, \`setTime\`, \`setTimestamp\` | \`java.sql.Date/Time/Timestamp\` |
| \`setObject(int, Object)\` | type générique (utile pour \`null\`) |
| \`setNull(int, Types.X)\` | \`NULL\` typé |
| \`clearParameters()\` | Réinitialise les paramètres |

:::exam \`Statement\` vs \`PreparedStatement\`
- \`Statement\` : SQL construit dynamiquement, **risque d’injection**, pas de précompilation, adapté aux requêtes sans paramètre.
- \`PreparedStatement\` : \`?\` + setters, **protection contre l’injection**, plan d’exécution réutilisable (performance), conversions de types vérifiées, code plus lisible.
- Un \`PreparedStatement\` est lié à **une** requête : on le réutilise en changeant les paramètres (\`setString\` puis \`executeQuery\` à nouveau), pas en changeant le SQL.
- Les index de paramètres commencent à **1**, comme les colonnes d’un \`ResultSet\`.
:::

## Performance et réutilisation

La requête est préparée une fois (analyse syntaxique, plan d’exécution) puis exécutée plusieurs fois avec des valeurs différentes :

\`\`\`java
try (PreparedStatement ps = cn.prepareStatement(
        "INSERT INTO etudiants (nom, moyenne) VALUES (?, ?)")) {
    for (Etudiant e : etudiants) {
        ps.setString(1, e.nom());
        ps.setDouble(2, e.moyenne());
        ps.addBatch();                 // met l'exécution en file
    }
    int[] compteurs = ps.executeBatch();   // exécution groupée
    System.out.println("Lignes insérées : " + compteurs.length);
}
\`\`\`

| Méthode batch | Rôle |
|---|---|
| \`addBatch()\` | Ajoute l’exécution courante (avec ses paramètres) au lot |
| \`executeBatch()\` | Exécute le lot, renvoie un \`int[]\` des lignes affectées |
| \`clearBatch()\` | Vide le lot |

Le batch réduit les allers-retours réseau, mais un \`BatchUpdateException\` peut signaler l’échec d’une partie du lot (voir la hiérarchie des \`SQLException\`).

## \`CallableStatement\` : procédures stockées

\`\`\`java
try (CallableStatement cs = cn.prepareCall("{call inscrire_etudiant(?, ?)}")) {
    cs.setString(1, "Amina");
    cs.setDouble(2, 15.5);
    cs.execute();
}

// Avec un paramètre de sortie
try (CallableStatement cs = cn.prepareCall("{? = call moyenne_generale()}")) {
    cs.registerOutParameter(1, Types.DOUBLE);
    cs.execute();
    double moyenne = cs.getDouble(1);
}
\`\`\`

Les paramètres \`IN\` se lient avec les setters, les paramètres \`OUT\` doivent être déclarés avec \`registerOutParameter\` avant \`execute()\`, puis lus avec les getters.

## Défense en profondeur

| Mesure | Rôle |
|---|---|
| **Requêtes préparées** | Séparation stricte code / données — la protection **principale** |
| Validation des entrées | Format, longueur, liste blanche — **complément**, jamais un substitut |
| Compte SQL à privilèges minimaux | Pas de \`DROP\`, \`GRANT\`, accès limité aux tables nécessaires |
| ORM / frameworks | MyBatis, JPA/Hibernate paramètrent aussi les requêtes (attention aux requêtes natives concaténées) |
| Journalisation / WAF | Détection d’anomalies, mais ne corrige pas la faille |
| Mots de passe hachés | Limite l’impact d’une fuite de la table \`utilisateurs\` |

:::piege Les faux amis
- \`PreparedStatement\` avec une requête construite par concaténation (\`"WHERE login = '" + saisie + "'"\`) **n’apporte aucune protection** : le SQL est déjà pollué avant la préparation.
- Échapper les quotes à la main (\`replace("'", "''")\`) est fragile (encodages, bases, types) : ne remplacez jamais les paramètres liés.
- \`ORDER BY ?\` ne fonctionne pas : un identifiant de colonne ne peut pas être un paramètre. Validez-le contre une **liste blanche** de colonnes autorisées.
- Une procédure stockée qui concatène en interne reste vulnérable : la protection doit être appliquée là où le SQL est construit.
:::

:::memo À retenir
- Injection SQL = donnée interprétée comme du code.
- \`?\` + setters = paramètres liés, jamais réinterprétés comme SQL.
- Les index de paramètres commencent à 1.
- \`addBatch\`/\`executeBatch\` pour les insertions en masse ; \`CallableStatement\` pour les procédures stockées.
- Privilèges minimaux et validation en complément, pas en remplacement.
:::`,
      examples: [
        {
          id: 'ch7-prepared-demo',
          title: 'Concaténation naïve vs requête paramétrée : fuite de toutes les lignes',
          code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    static final String[] COLONNES = {"id", "login", "role"};
    static final String[][] UTILISATEURS = {
        {"1", "amina", "ADMIN"},
        {"2", "youssef", "ETUDIANT"},
        {"3", "salma", "ETUDIANT"},
        {"4", "karim", "ETUDIANT"}
    };

    static boolean conditionVraie(String condition, String[] ligne) {
        int egal = condition.indexOf('=');
        if (egal < 0) return false;
        String gauche = valeur(condition.substring(0, egal).trim(), ligne);
        String droite = valeur(condition.substring(egal + 1).trim(), ligne);
        return gauche.equals(droite);
    }

    static String valeur(String token, String[] ligne) {
        if (token.length() >= 2 && token.startsWith("'") && token.endsWith("'")) {
            return token.substring(1, token.length() - 1);
        }
        for (int i = 0; i < COLONNES.length; i++) {
            if (COLONNES[i].equals(token)) return ligne[i];
        }
        return token;
    }

    static List<String[]> executerNaif(String saisie) {
        String sql = "SELECT id, login, role FROM utilisateurs WHERE login = '" + saisie + "'";
        System.out.println("SQL construit : " + sql);
        String condition = sql.substring(sql.indexOf("WHERE") + 5).trim();
        List<String[]> resultat = new ArrayList<>();
        for (String[] ligne : UTILISATEURS) {
            for (String disjonction : condition.split(" OR ")) {
                if (conditionVraie(disjonction, ligne)) {
                    resultat.add(ligne);
                    break;
                }
            }
        }
        return resultat;
    }

    static List<String[]> executerPrepare(String saisie) {
        String sql = "SELECT id, login, role FROM utilisateurs WHERE login = ?";
        System.out.println("SQL préparé : " + sql);
        System.out.println("Paramètre 1 (String) : \\"" + saisie + "\\"");
        List<String[]> resultat = new ArrayList<>();
        for (String[] ligne : UTILISATEURS) {
            if (ligne[1].equals(saisie)) {
                resultat.add(ligne);
            }
        }
        return resultat;
    }

    static void afficher(List<String[]> lignes) {
        for (String[] l : lignes) {
            System.out.println("  -> " + l[0] + " | " + l[1] + " | " + l[2]);
        }
        System.out.println("Lignes retournées : " + lignes.size());
    }

    public static void main(String[] args) {
        System.out.println("=== 1. Requête naïve, saisie normale : salma ===");
        afficher(executerNaif("salma"));

        System.out.println();
        System.out.println("=== 2. Requête naïve, saisie malveillante : ' OR '1'='1 ===");
        afficher(executerNaif("' OR '1'='1"));

        System.out.println();
        System.out.println("=== 3. Requête préparée, même saisie malveillante ===");
        afficher(executerPrepare("' OR '1'='1"));

        System.out.println();
        System.out.println("=== 4. Requête préparée, saisie normale : salma ===");
        afficher(executerPrepare("salma"));
    }
}
`,
          expected: `=== 1. Requête naïve, saisie normale : salma ===
SQL construit : SELECT id, login, role FROM utilisateurs WHERE login = 'salma'
  -> 3 | salma | ETUDIANT
Lignes retournées : 1

=== 2. Requête naïve, saisie malveillante : ' OR '1'='1 ===
SQL construit : SELECT id, login, role FROM utilisateurs WHERE login = '' OR '1'='1'
  -> 1 | amina | ADMIN
  -> 2 | youssef | ETUDIANT
  -> 3 | salma | ETUDIANT
  -> 4 | karim | ETUDIANT
Lignes retournées : 4

=== 3. Requête préparée, même saisie malveillante ===
SQL préparé : SELECT id, login, role FROM utilisateurs WHERE login = ?
Paramètre 1 (String) : "' OR '1'='1"
Lignes retournées : 0

=== 4. Requête préparée, saisie normale : salma ===
SQL préparé : SELECT id, login, role FROM utilisateurs WHERE login = ?
Paramètre 1 (String) : "salma"
  -> 3 | salma | ETUDIANT
Lignes retournées : 1
`,
          note: 'Le moteur simplifié illustre fidèlement la faille : la chaîne injectée devient un `OR` toujours vrai, donc les 4 lignes fuient. Avec le paramètre lié, la même saisie est comparée littéralement à `login` : aucune ligne ne correspond. Un vrai `PreparedStatement` transmet la valeur hors du texte SQL.'
        }
      ]
    },
    {
      id: 'ch7-crud',
      title: 'ResultSet et CRUD : SELECT, INSERT, UPDATE, DELETE avec Java',
      content: `## Du \`ResultSet\` à l’objet métier

En JDBC « pur », chaque ligne est lue manuellement et convertie en objet Java. Depuis Java 16, un \`record\` est idéal pour un objet de transfert immuable :

\`\`\`java
public record Etudiant(int id, String nom, double moyenne) {}

public Optional<Etudiant> trouverParId(Connection cn, int id) throws SQLException {
    String sql = "SELECT id, nom, moyenne FROM etudiants WHERE id = ?";
    try (PreparedStatement ps = cn.prepareStatement(sql)) {
        ps.setInt(1, id);
        try (ResultSet rs = ps.executeQuery()) {
            if (rs.next()) {
                return Optional.of(new Etudiant(
                        rs.getInt("id"),
                        rs.getString("nom"),
                        rs.getDouble("moyenne")));
            }
            return Optional.empty();
        }
    }
}
\`\`\`

- \`rs.next()\` est indispensable **avant** toute lecture : le curseur démarre avant la première ligne.
- \`Optional.empty()\` traduit l’absence de ligne ; ne renvoyez pas \`null\` pour un objet métier.
- Les noms de colonnes sont préférables aux indices : plus lisibles et robustes à un changement d’ordre du \`SELECT\`.

## \`executeQuery\` vs \`executeUpdate\`

| Méthode | Requêtes | Retour |
|---|---|---|
| \`executeQuery(sql)\` | \`SELECT\` | \`ResultSet\` |
| \`executeUpdate(sql)\` | \`INSERT\`, \`UPDATE\`, \`DELETE\`, DDL | \`int\` : nombre de lignes affectées (0 pour un DDL) |
| \`execute(sql)\` | Tout | \`boolean\` : vrai si un \`ResultSet\` est disponible |

Le nombre de lignes renvoyé par \`executeUpdate\` permet de détecter une mise à jour « dans le vide » : \`0\` signifie qu’aucune ligne ne correspondait à la clause \`WHERE\`.

## SQL de référence

\`\`\`sql
CREATE TABLE etudiants (
    id      INT AUTO_INCREMENT PRIMARY KEY,
    nom     VARCHAR(50) NOT NULL,
    moyenne DOUBLE,
    email   VARCHAR(100) UNIQUE
);

INSERT INTO etudiants (nom, moyenne, email) VALUES ('Amina', 15.5, 'amina@uae.ac.ma');
SELECT id, nom, moyenne FROM etudiants WHERE moyenne >= 12 ORDER BY moyenne DESC;
UPDATE etudiants SET moyenne = 16.0 WHERE id = 1;
DELETE FROM etudiants WHERE id = 1;
\`\`\`

| Opération | SQL | Méthode JDBC |
|---|---|---|
| Create | \`INSERT\` | \`executeUpdate\` (+ clés générées) |
| Read | \`SELECT\` | \`executeQuery\` |
| Update | \`UPDATE\` | \`executeUpdate\` |
| Delete | \`DELETE\` | \`executeUpdate\` |

## Clés générées

\`\`\`java
String sql = "INSERT INTO etudiants (nom, moyenne) VALUES (?, ?)";
try (PreparedStatement ps = cn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
    ps.setString(1, "Amina");
    ps.setDouble(2, 15.5);
    ps.executeUpdate();
    try (ResultSet cles = ps.getGeneratedKeys()) {
        if (cles.next()) {
            int id = cles.getInt(1);
            System.out.println("Identifiant généré : " + id);
        }
    }
}
\`\`\`

\`Statement.RETURN_GENERATED_KEYS\` demande au pilote de renvoyer la clé auto-incrémentée. Selon le SGBD, \`getGeneratedKeys()\` peut renvoyer une ou plusieurs colonnes ; l’indice 1 est la clé primaire dans le cas courant.

## Gestion des valeurs \`NULL\`

\`\`\`java
double moyenne = rs.getDouble("moyenne");
boolean etaitNull = rs.wasNull();          // à appeler IMMÉDIATEMENT après le get

String email = rs.getString("email");       // null si la colonne est NULL

// Écriture d'un NULL typé
if (email == null) {
    ps.setNull(3, java.sql.Types.VARCHAR);
} else {
    ps.setString(3, email);
}
\`\`\`

- \`getInt\`/\`getDouble\` renvoient **0** pour \`NULL\` : \`wasNull()\` lève l’ambiguïté.
- \`getObject\` renvoie \`null\` pour \`NULL\` (et le type naturel sinon).
- \`setNull(index, Types.X)\` déclare le type SQL du \`NULL\`, ce qui évite certaines erreurs de pilote.

## Hiérarchie des \`SQLException\`

\`\`\`diagram
SQLException                       (checked, java.sql)
 ├── SQLTransientException         échec temporaire → réessayer possible
 │    ├── SQLTransientConnectionException
 │    └── SQLTimeoutException
 ├── SQLNonTransientException      réessayer sans correction = nouvel échec
 │    ├── SQLSyntaxErrorException
 │    ├── SQLIntegrityConstraintViolationException   (clé dupliquée, FK, NOT NULL)
 │    └── SQLInvalidAuthorizationSpecException
 ├── SQLRecoverableException
 └── BatchUpdateException          échec partiel d'un executeBatch
\`\`\`

| Méthode | Information |
|---|---|
| \`getMessage()\` | Message lisible du pilote |
| \`getSQLState()\` | Code standard à 5 caractères (ex. \`23505\` = violation d’unicité en SQL standard) |
| \`getErrorCode()\` | Code **propre au SGBD** (ex. 1062 chez MySQL) |
| \`getNextException()\` | Chaîne d’exceptions (un batch peut en produire plusieurs) |

\`\`\`java
try {
    ps.executeUpdate();
} catch (SQLIntegrityConstraintViolationException e) {
    // doublon de clé primaire ou d'email unique
    System.out.println("Conflit d'unicité : " + e.getMessage());
} catch (SQLException e) {
    System.out.println("SQLState=" + e.getSQLState() + ", code=" + e.getErrorCode());
    throw e;   // ne jamais avaler une SQLException silencieusement
}
\`\`\`

:::exam À retenir
- \`executeQuery\` → \`ResultSet\` ; \`executeUpdate\` → \`int\` (lignes affectées).
- \`RETURN_GENERATED_KEYS\` + \`getGeneratedKeys()\` pour récupérer l’\`id\` auto-généré.
- \`wasNull()\` juste après un \`getX\` pour distinguer \`0\` de \`NULL\`.
- \`SQLException\` est **vérifiée** ; ses sous-classes \`SQLIntegrityConstraintViolationException\`, \`SQLSyntaxErrorException\`, \`BatchUpdateException\` précisent la cause.
- \`SQLState\` est standard, \`getErrorCode\` est propre au SGBD.
:::

:::piege Ressources et \`ResultSet\`
Un \`ResultSet\` est fermé automatiquement quand son \`Statement\` est fermé, mais fermez-le explicitement (try-with-resources imbriqué) pour libérer le curseur au plus tôt. Ne stockez **jamais** un \`ResultSet\` dans un champ : il n’est valide que pendant la connexion.
:::`,
      examples: [
        {
          id: 'ch7-crud-demo',
          title: 'DAO en mémoire : create, read, update, delete avec id généré',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class Main {
    record Etudiant(int id, String nom, double moyenne) {}

    static class EtudiantDao {
        private final List<Etudiant> table = new ArrayList<>();
        private int prochainId = 1;

        Etudiant creer(String nom, double moyenne) {
            Etudiant e = new Etudiant(prochainId++, nom, moyenne);
            table.add(e);
            return e; // équivalent de RETURN_GENERATED_KEYS
        }

        Optional<Etudiant> trouverParId(int id) {
            for (Etudiant e : table) {
                if (e.id() == id) return Optional.of(e);
            }
            return Optional.empty();
        }

        List<Etudiant> listerTries() {
            List<Etudiant> copie = new ArrayList<>(table);
            copie.sort((a, b) -> Integer.compare(a.id(), b.id()));
            return copie;
        }

        int mettreAJour(int id, double nouvelleMoyenne) {
            for (int i = 0; i < table.size(); i++) {
                Etudiant e = table.get(i);
                if (e.id() == id) {
                    table.set(i, new Etudiant(e.id(), e.nom(), nouvelleMoyenne));
                    return 1;
                }
            }
            return 0;
        }

        int supprimer(int id) {
            return table.removeIf(e -> e.id() == id) ? 1 : 0;
        }

        int compter() { return table.size(); }
    }

    public static void main(String[] args) {
        EtudiantDao dao = new EtudiantDao();

        Etudiant a = dao.creer("Amina", 15.5);
        Etudiant b = dao.creer("Youssef", 11.0);
        Etudiant c = dao.creer("Salma", 17.25);
        System.out.println("INSERT -> id généré " + a.id() + " pour " + a.nom());
        System.out.println("INSERT -> id généré " + b.id() + " pour " + b.nom());
        System.out.println("INSERT -> id généré " + c.id() + " pour " + c.nom());
        System.out.println("SELECT * -> " + dao.compter() + " étudiants");
        for (Etudiant e : dao.listerTries()) {
            System.out.println("  #" + e.id() + " " + e.nom() + " : " + e.moyenne());
        }

        int modifiees = dao.mettreAJour(2, 13.5);
        System.out.println("UPDATE id=2 -> " + modifiees + " ligne(s) ; nouvelle moyenne : "
                + dao.trouverParId(2).map(Etudiant::moyenne).orElse(-1.0));
        System.out.println("UPDATE id=99 -> " + dao.mettreAJour(99, 10.0) + " ligne(s)");

        int supprimees = dao.supprimer(1);
        System.out.println("DELETE id=1 -> " + supprimees + " ligne(s)");
        System.out.println("SELECT id=1 -> " + dao.trouverParId(1).map(Etudiant::toString).orElse("absent"));
        System.out.println("SELECT * -> reste " + dao.compter() + " étudiants : "
                + dao.listerTries().stream().map(Etudiant::nom).toList());
    }
}
`,
          expected: `INSERT -> id généré 1 pour Amina
INSERT -> id généré 2 pour Youssef
INSERT -> id généré 3 pour Salma
SELECT * -> 3 étudiants
  #1 Amina : 15.5
  #2 Youssef : 11.0
  #3 Salma : 17.25
UPDATE id=2 -> 1 ligne(s) ; nouvelle moyenne : 13.5
UPDATE id=99 -> 0 ligne(s)
DELETE id=1 -> 1 ligne(s)
SELECT id=1 -> absent
SELECT * -> reste 2 étudiants : [Youssef, Salma]
`,
          note: 'Le DAO simule le contrat JDBC : `creer` renvoie l’objet avec son identifiant généré, `mettreAJour` et `supprimer` renvoient le nombre de lignes affectées (0 si aucune), `trouverParId` renvoie un `Optional`. Le tri par `id` rend l’affichage déterministe.'
        }
      ]
    },
    {
      id: 'ch7-transactions',
      title: 'Transactions, ACID et niveaux d’isolation',
      content: `## Qu’est-ce qu’une transaction ?

Une **transaction** est une **unité de travail** indivisible : un ensemble d’opérations SQL qui réussissent **toutes** ou échouent **toutes**. Exemple canonique : un virement débite un compte **et** crédite l’autre ; il serait inacceptable de débiter sans créditer.

En JDBC, le mode par défaut est **autocommit = true** : chaque instruction est validée immédiatement. Pour grouper des opérations :

\`\`\`java
cn.setAutoCommit(false);   // début du mode transactionnel
try {
    // ... plusieurs executeUpdate ...
    cn.commit();           // validation
} catch (SQLException e) {
    cn.rollback();         // annulation de TOUT le travail
    throw e;
} finally {
    cn.setAutoCommit(true); // restauration pour la suite (pool)
}
\`\`\`

## Propriétés ACID

| Propriété | Définition | Garantie |
|---|---|---|
| **A**tomicité | Tout ou rien | \`commit\` / \`rollback\` |
| **C**ohérence | La base passe d’un état valide à un état valide | Contraintes (PK, FK, \`CHECK\`, \`NOT NULL\`), triggers |
| **I**solation | Les transactions concurrentes ne se perturbent pas mutuellement | Niveaux d’isolation, verrous, MVCC |
| **D**urabilité | Une transaction validée survit à un crash | Journal (*write-ahead log*), \`fsync\` |

:::definition Transaction
Une transaction est une séquence d’opérations qui respecte ACID. Elle commence implicitement à la première instruction après \`setAutoCommit(false)\` (ou au premier \`BEGIN\`), et se termine par \`commit()\` (validation durable) ou \`rollback()\` (annulation).
:::

## Virement bancaire avec rollback

\`\`\`java
public void transferer(Connection cn, int source, int cible, double montant) throws SQLException {
    cn.setAutoCommit(false);
    try (PreparedStatement debit = cn.prepareStatement(
             "UPDATE comptes SET solde = solde - ? WHERE id = ? AND solde >= ?");
         PreparedStatement credit = cn.prepareStatement(
             "UPDATE comptes SET solde = solde + ? WHERE id = ?")) {

        debit.setDouble(1, montant);
        debit.setInt(2, source);
        debit.setDouble(3, montant);
        int lignesDebitees = debit.executeUpdate();
        if (lignesDebitees != 1) {
            throw new SQLException("Solde insuffisant sur le compte " + source);
        }

        credit.setDouble(1, montant);
        credit.setInt(2, cible);
        int lignesCreditees = credit.executeUpdate();
        if (lignesCreditees != 1) {
            throw new SQLException("Compte cible introuvable : " + cible);
        }

        cn.commit();
    } catch (SQLException e) {
        cn.rollback();          // annule le débit déjà effectué
        throw e;
    } finally {
        cn.setAutoCommit(true);
    }
}
\`\`\`

Le \`WHERE solde >= ?\` rend le débit conditionnel : si le solde est insuffisant, \`executeUpdate\` renvoie 0 et l’on lève une exception, ce qui déclenche le \`rollback\`.

## Points de sauvegarde (*savepoints*)

Un \`Savepoint\` permet d’annuler une **partie** de la transaction sans perdre le travail précédent :

\`\`\`java
cn.setAutoCommit(false);
try {
    insererCommande(cn);
    Savepoint apresCommande = cn.setSavepoint("apres_commande");

    try {
        insererLignes(cn);          // peut échouer partiellement
    } catch (SQLException e) {
        cn.rollback(apresCommande); // annule seulement les lignes
    }

    cn.commit();                    // valide la commande et ce qui a réussi
} catch (SQLException e) {
    cn.rollback();
    throw e;
} finally {
    cn.setAutoCommit(true);
}
\`\`\`

\`releaseSavepoint(sp)\` libère un point devenu inutile. Le support des savepoints dépend du SGBD (largement supporté par MySQL InnoDB, PostgreSQL, Oracle, H2).

## Niveaux d’isolation et anomalies

| Niveau (\`Connection.\`) | Dirty read | Non-repeatable read | Phantom read |
|---|---|---|---|
| \`TRANSACTION_READ_UNCOMMITTED\` | **possible** | possible | possible |
| \`TRANSACTION_READ_COMMITTED\` | non | **possible** | possible |
| \`TRANSACTION_REPEATABLE_READ\` | non | non | **possible** (souvent évité en pratique : MySQL InnoDB, PostgreSQL) |
| \`TRANSACTION_SERIALIZABLE\` | non | non | non |

| Anomalie | Définition | Exemple |
|---|---|---|
| **Dirty read** (lecture sale) | Lire une donnée **non validée** par une autre transaction | T1 débite, T2 lit le nouveau solde, T1 fait \`rollback\` : T2 a lu une valeur qui n’a jamais existé |
| **Non-repeatable read** | Relire la même ligne et obtenir une valeur **différente** dans la même transaction | T1 lit le solde 100, T2 met à jour à 200 et commit, T1 relit 200 |
| **Phantom read** | Une requête répétée renvoie des **lignes différentes** (apparition/disparition) | T1 compte 10 étudiants, T2 insère un étudiant et commit, T1 recompte 11 |

\`\`\`java
cn.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
\`\`\`

Plus le niveau est élevé, plus l’isolation est forte, mais plus la **concurrence** baisse (verrous ou détection de conflits). \`READ_COMMITTED\` est le défaut de PostgreSQL et Oracle ; MySQL InnoDB utilise \`REPEATABLE_READ\` par défaut.

## Verrous et interblocages côté base

Pour garantir l’isolation, le SGBD pose des **verrous** (lignes, pages, tables) ou utilise la **MVCC** (versions multiples). Deux transactions peuvent se bloquer mutuellement : la base détecte le **deadlock** et annule l’une d’elles (\`SQLException\` avec un \`SQLState\` de type \`40001\` ou un code propriétaire comme 1213 chez MySQL).

| Bonne pratique | Effet |
|---|---|
| Transactions **courtes** | Moins de verrous détenus, moins de conflits |
| Accès aux tables/lignes dans un **ordre stable** | Réduit les cycles d’attente |
| Index sur les colonnes filtrées | Verrous plus fins, moins de scans |
| Réessayer une transaction annulée (\`40001\`) | Tolérance aux deadlocks |
| Éviter les attentes utilisateur dans une transaction | Ne pas garder une transaction ouverte pendant une saisie |

:::piege Pièges classiques
- Oublier \`setAutoCommit(true)\` dans le \`finally\` : la connexion rendue au pool reste en mode manuel et les transactions suivantes ne sont jamais validées.
- Ne pas faire \`rollback\` dans le \`catch\` : la transaction reste ouverte avec des verrous.
- \`commit\` sans \`try/catch\` autour : une exception après le débit laisse la transaction en suspens.
- \`Connection.close()\` **sans commit** : selon le pilote, la transaction est annulée (comportement recommandé) — ne comptez jamais dessus.
:::

:::exam À retenir
- Autocommit par défaut ; \`setAutoCommit(false)\` + \`commit\`/\`rollback\` pour une unité de travail.
- ACID : Atomicité, Cohérence, Isolation, Durabilité.
- Quatre niveaux d’isolation ; \`SERIALIZABLE\` = aucune anomalie mais concurrence minimale.
- \`Savepoint\` = rollback partiel.
- Un deadlock est résolu par le SGBD qui annule une transaction : prévoyez un réessai.
:::`,
      examples: [
        {
          id: 'ch7-transactions-demo',
          title: 'Virement transactionnel simulé : commit et rollback avec restauration',
          code: `import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    static class OperationRefuseeException extends Exception {
        OperationRefuseeException(String message) { super(message); }
    }

    static class Compte {
        final String numero;
        int solde;
        Compte(String numero, int solde) {
            this.numero = numero;
            this.solde = solde;
        }
    }

    static class Banque {
        private final Map<String, Compte> comptes = new LinkedHashMap<>();
        private final int plafond;

        Banque(int plafond) { this.plafond = plafond; }

        void ouvrir(String numero, int soldeInitial) {
            comptes.put(numero, new Compte(numero, soldeInitial));
        }

        Compte get(String numero) { return comptes.get(numero); }

        void transferer(String source, String destination, int montant) throws OperationRefuseeException {
            Compte cSource = comptes.get(source);
            Compte cDest = comptes.get(destination);
            if (cSource == null || cDest == null) {
                throw new OperationRefuseeException("Compte introuvable");
            }

            int sauvegardeSource = cSource.solde;
            int sauvegardeDest = cDest.solde;
            try {
                if (montant <= 0) {
                    throw new OperationRefuseeException("Montant invalide : " + montant);
                }
                if (cSource.solde < montant) {
                    throw new OperationRefuseeException("Solde insuffisant sur " + source
                            + " (" + cSource.solde + " < " + montant + ")");
                }

                cSource.solde -= montant; // débit effectué

                if (cDest.solde + montant > plafond) {
                    throw new OperationRefuseeException("Plafond de " + destination
                            + " dépassé (" + (cDest.solde + montant) + " > " + plafond + ")");
                }
                cDest.solde += montant; // crédit

                System.out.println("  COMMIT : " + source + " -> " + destination + " de " + montant);
            } catch (OperationRefuseeException e) {
                cSource.solde = sauvegardeSource;
                cDest.solde = sauvegardeDest;
                System.out.println("  ROLLBACK : " + e.getMessage() + " -> soldes restaurés");
                throw e;
            }
        }

        void afficher() {
            StringBuilder sb = new StringBuilder("  Soldes :");
            for (Compte c : comptes.values()) {
                sb.append(" ").append(c.numero).append("=").append(c.solde);
            }
            System.out.println(sb);
        }
    }

    static void executer(Banque banque, String source, String destination, int montant) {
        System.out.println("Virement " + source + " -> " + destination + " de " + montant);
        try {
            banque.transferer(source, destination, montant);
        } catch (OperationRefuseeException e) {
            System.out.println("  Échec : " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        Banque banque = new Banque(1000);
        banque.ouvrir("A", 1000);
        banque.ouvrir("B", 250);

        System.out.println("=== État initial ===");
        banque.afficher();

        executer(banque, "A", "B", 300);
        banque.afficher();

        executer(banque, "A", "B", 500);
        banque.afficher();

        executer(banque, "B", "A", 100);
        banque.afficher();

        executer(banque, "B", "A", 600);
        banque.afficher();

        System.out.println("Total conservé : " + (banque.get("A").solde + banque.get("B").solde));
    }
}
`,
          expected: `=== État initial ===
  Soldes : A=1000 B=250
Virement A -> B de 300
  COMMIT : A -> B de 300
  Soldes : A=700 B=550
Virement A -> B de 500
  ROLLBACK : Plafond de B dépassé (1050 > 1000) -> soldes restaurés
  Échec : Plafond de B dépassé (1050 > 1000)
  Soldes : A=700 B=550
Virement B -> A de 100
  COMMIT : B -> A de 100
  Soldes : A=800 B=450
Virement B -> A de 600
  ROLLBACK : Solde insuffisant sur B (450 < 600) -> soldes restaurés
  Échec : Solde insuffisant sur B (450 < 600)
  Soldes : A=800 B=450
Total conservé : 1250
`,
          note: 'Le second virement débite d’abord A (700 → 200) puis échoue sur le plafond de B : le `catch` restaure les deux soldes, exactement comme un `rollback` JDBC annule le débit déjà exécuté. Le total reste constant (1250), preuve de l’atomicité.'
        }
      ]
    },
    {
      id: 'ch7-dao-pool',
      title: 'DAO, Service et pool de connexions (HikariCP)',
      content: `## Séparer les responsabilités : l’architecture en couches

Une application qui parle à une base de données ne doit pas mettre du SQL partout. L’architecture en couches isole chaque responsabilité :

\`\`\`diagram
┌─────────────────────────────────────────────────────────────┐
│  Présentation (Controller console, REST, JavaFX)            │
│  → valide les entrées, formate les réponses, AUCUN SQL      │
└───────────────────────────┬─────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  Service / Métier                                           │
│  → règles métier, calculs, transactions, orchestration      │
└───────────────────────────┬─────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  Repository / DAO                                           │
│  → SQL, mapping ResultSet ↔ objets, CRUD                    │
└───────────────────────────┬─────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  Base de données (MySQL, PostgreSQL, H2…)                   │
└─────────────────────────────────────────────────────────────┘
\`\`\`

- **Controller** : reçoit la demande, convertit les paramètres, appelle le service et présente le résultat. Il ne connaît ni JDBC ni le SQL.
- **Service** : contient les **règles métier** (validation, calcul de mention, virement, droits d’accès) et délimite les **transactions**.
- **Repository / DAO** (*Data Access Object*) : centralise l’accès aux données. Une interface décrit le contrat, une implémentation JDBC contient le SQL.
- **Modèle de domaine** : objets métier (\`Etudiant\`, \`Compte\`, \`Commande\`) indépendants de la base.
- **DTO** (*Data Transfer Object*) : objet plat destiné au transport (API, formulaire), distinct de l’entité persistée si les besoins diffèrent.

La dépendance va **vers l’intérieur** : le service dépend d’une **interface** de repository, jamais d’une implémentation concrète. C’est ce qui permet de tester le service avec un faux repository en mémoire, sans base de données.

## Le patron DAO en Java

\`\`\`java
public interface EtudiantRepository {
    Etudiant save(Etudiant e);
    Optional<Etudiant> findById(int id);
    List<Etudiant> findAll();
    boolean deleteById(int id);
}
\`\`\`

Une implémentation JDBC réelle injecte un \`DataSource\` et ferme systématiquement \`Connection\`, \`PreparedStatement\` et \`ResultSet\` :

\`\`\`java
public class JdbcEtudiantRepository implements EtudiantRepository {
    private static final String SELECT_BY_ID =
        "SELECT id, nom, moyenne FROM etudiants WHERE id = ?";

    private final DataSource dataSource;

    public JdbcEtudiantRepository(DataSource dataSource) { // injection par constructeur
        this.dataSource = dataSource;
    }

    @Override
    public Optional<Etudiant> findById(int id) {
        try (Connection cn = dataSource.getConnection();
             PreparedStatement ps = cn.prepareStatement(SELECT_BY_ID)) {
            ps.setInt(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(map(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DataAccessException("Lecture de l'étudiant " + id + " impossible", e);
        }
    }

    private Etudiant map(ResultSet rs) throws SQLException {
        return new Etudiant(rs.getInt("id"), rs.getString("nom"), rs.getDouble("moyenne"));
    }

    // save, findAll, deleteById suivent le même modèle try-with-resources
}
\`\`\`

**Avantages du DAO** : SQL centralisé et testable, service indépendant de la technologie (JDBC, JPA, API externe), mapping des colonnes à un seul endroit, facilité de remplacement de la base.

## Pool de connexions et HikariCP

Ouvrir une connexion JDBC est **coûteux** (poignée de main réseau, authentification, allocation côté serveur). Un **pool** garde un ensemble de connexions ouvertes et les prête aux requêtes, puis les récupère. C’est indispensable en application web.

**HikariCP** est le pool par défaut de Spring Boot, réputé pour sa rapidité et sa robustesse.

\`\`\`java
HikariConfig config = new HikariConfig();
config.setJdbcUrl("jdbc:postgresql://localhost:5432/gestion");
config.setUsername("app");
config.setPassword("secret");
config.setMaximumPoolSize(10);        // connexions simultanées max
config.setMinimumIdle(2);             // connexions maintenues au repos
config.setConnectionTimeout(5_000);   // attente max d'une connexion (ms)
config.setIdleTimeout(600_000);       // fermeture des connexions inactives
config.setLeakDetectionThreshold(10_000); // alerte si une connexion n'est pas rendue

HikariDataSource dataSource = new HikariDataSource(config);

// Utilisation : la connexion est rendue au pool à la fermeture du try
try (Connection cn = dataSource.getConnection();
     PreparedStatement ps = cn.prepareStatement("SELECT * FROM etudiants")) {
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
            System.out.println(rs.getString("nom"));
        }
    }
}
\`\`\`

En production, le \`DataSource\` est créé **une seule fois** au démarrage et injecté dans les repositories. On ferme le pool (\`dataSource.close()\`) à l’arrêt de l’application. Ne jamais appeler \`DriverManager.getConnection\` à chaque requête.

:::exam À retenir
- **DAO/Repository** = seule couche qui contient le SQL ; **Service** = règles métier et transactions ; **Controller** = présentation.
- Le service dépend d’une **interface**, pas d’une implémentation : injection de dépendances et testabilité.
- Un **pool** réutilise les connexions ; \`maximumPoolSize\` doit être dimensionné (souvent 10–20, pas 500).
- Une connexion **non fermée** finit par épuiser le pool : toujours \`try-with-resources\`.
- \`DataSource\` est l’abstraction standard (\`javax.sql.DataSource\`) : le code applicatif ne dépend pas de HikariCP directement.
:::

:::piege Erreurs fréquentes
- **Fuite de connexion** : oublier de fermer \`Connection\`/\`ResultSet\` → pool épuisé, application bloquée.
- **N+1 requêtes** : charger 100 étudiants puis exécuter une requête par étudiant pour sa filière. Préférez une jointure ou un chargement groupé.
- **SQL dans le controller** : impossible à tester, dupliqué, vulnérable. Passez par le repository.
- **Pool surdimensionné** : plus de connexions que la base ne peut en gérer → contention et erreurs. Un pool plus petit est souvent plus efficace.
:::

:::astuce Test sans base
Le service se teste avec un \`InMemoryEtudiantRepository\` (comme dans l’exemple exécutable) ou un mock : aucune base, aucun réseau, tests rapides et déterministes. C’est le principe d’inversion de dépendance appliqué aux données.
:::`,
      examples: [
        {
          id: 'ch7-dao-pool-demo',
          title: 'Architecture en couches : repository en mémoire, service et contrôleur console',
          code: `import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

public class Main {

    // ------------------------- Modèle de domaine -------------------------
    static class Etudiant {
        private final int id;
        private final String nom;
        private final double moyenne;

        Etudiant(int id, String nom, double moyenne) {
            this.id = id;
            this.nom = nom;
            this.moyenne = moyenne;
        }

        int getId() { return id; }
        String getNom() { return nom; }
        double getMoyenne() { return moyenne; }
    }

    // --------------------- Contrat du repository (DAO) -------------------
    interface EtudiantRepository {
        Etudiant save(Etudiant e);
        Optional<Etudiant> findById(int id);
        List<Etudiant> findAll();
        boolean deleteById(int id);
    }

    // ------------- Implémentation en mémoire (remplace JDBC) -------------
    static class InMemoryEtudiantRepository implements EtudiantRepository {
        private final Map<Integer, Etudiant> table = new LinkedHashMap<>();
        private int sequence = 0;

        @Override
        public Etudiant save(Etudiant e) {
            int id = e.getId() == 0 ? ++sequence : e.getId();
            Etudiant stocke = new Etudiant(id, e.getNom(), e.getMoyenne());
            table.put(id, stocke);
            return stocke;
        }

        @Override
        public Optional<Etudiant> findById(int id) {
            return Optional.ofNullable(table.get(id));
        }

        @Override
        public List<Etudiant> findAll() {
            return new ArrayList<>(table.values());
        }

        @Override
        public boolean deleteById(int id) {
            return table.remove(id) != null;
        }
    }

    // ----------------------------- Service -------------------------------
    static class EtudiantService {
        private final EtudiantRepository repository;

        EtudiantService(EtudiantRepository repository) { // injection par constructeur
            this.repository = repository;
        }

        Etudiant inscrire(String nom, double moyenne) {
            if (nom == null || nom.isBlank()) {
                throw new IllegalArgumentException("Nom obligatoire");
            }
            if (moyenne < 0 || moyenne > 20) {
                throw new IllegalArgumentException("Moyenne hors barème");
            }
            return repository.save(new Etudiant(0, nom.trim(), moyenne));
        }

        List<Etudiant> listerTries() {
            List<Etudiant> tous = repository.findAll();
            tous.sort(Comparator.comparing(Etudiant::getNom));
            return tous;
        }

        String mention(double moyenne) {
            if (moyenne >= 16) return "Très bien";
            if (moyenne >= 14) return "Bien";
            if (moyenne >= 12) return "Assez bien";
            if (moyenne >= 10) return "Passable";
            return "Insuffisant";
        }

        Map<String, Long> repartitionMentions() {
            Map<String, Long> compteur = new TreeMap<>();
            for (String m : List.of("Très bien", "Bien", "Assez bien", "Passable", "Insuffisant")) {
                compteur.put(m, 0L);
            }
            for (Etudiant e : repository.findAll()) {
                compteur.merge(mention(e.getMoyenne()), 1L, Long::sum);
            }
            return compteur;
        }

        boolean supprimer(int id) {
            return repository.deleteById(id);
        }
    }

    // --------------------------- Présentation ----------------------------
    static class EtudiantController {
        private final EtudiantService service;

        EtudiantController(EtudiantService service) {
            this.service = service;
        }

        void afficherRapport() {
            System.out.println("=== Liste des étudiants (triée par nom) ===");
            System.out.printf(Locale.ROOT, "%-10s %-6s %-8s %s%n", "Nom", "ID", "Moyenne", "Mention");
            for (Etudiant e : service.listerTries()) {
                System.out.printf(Locale.ROOT, "%-10s %-6d %-8.2f %s%n",
                        e.getNom(), e.getId(), e.getMoyenne(), service.mention(e.getMoyenne()));
            }
            System.out.println();
            System.out.println("Répartition des mentions : " + service.repartitionMentions());
        }
    }

    public static void main(String[] args) {
        // Câblage manuel : la couche métier reçoit une abstraction
        EtudiantRepository repository = new InMemoryEtudiantRepository();
        EtudiantService service = new EtudiantService(repository);
        EtudiantController controller = new EtudiantController(service);

        service.inscrire("Salma", 16.5);
        service.inscrire("Omar", 12.25);
        service.inscrire("Amina", 8.75);
        service.inscrire("Yassine", 18.0);

        try {
            service.inscrire("   ", 10);
        } catch (IllegalArgumentException e) {
            System.out.println("Validation : " + e.getMessage());
        }
        try {
            service.inscrire("Nadia", 25);
        } catch (IllegalArgumentException e) {
            System.out.println("Validation : " + e.getMessage());
        }

        controller.afficherRapport();

        System.out.println("Suppression de l'id 2 : " + service.supprimer(2));
        System.out.println("Suppression de l'id 99 : " + service.supprimer(99));
        System.out.println("Étudiants restants : " + service.listerTries().size());
        System.out.println("Recherche id 4 : " + repository.findById(4).map(Etudiant::getNom).orElse("absent"));
    }
}
`,
          expected: `Validation : Nom obligatoire
Validation : Moyenne hors barème
=== Liste des étudiants (triée par nom) ===
Nom        ID     Moyenne  Mention
Amina      3      8.75     Insuffisant
Omar       2      12.25    Assez bien
Salma      1      16.50    Très bien
Yassine    4      18.00    Très bien

Répartition des mentions : {Assez bien=1, Bien=0, Insuffisant=1, Passable=0, Très bien=2}
Suppression de l'id 2 : true
Suppression de l'id 99 : false
Étudiants restants : 3
Recherche id 4 : Yassine
`,
          note: 'Le `Controller` ne connaît que le `Service`, qui ne connaît que l’interface `EtudiantRepository`. Remplacer `InMemoryEtudiantRepository` par `JdbcEtudiantRepository` (avec un `DataSource`) ne change **aucune ligne** du service ni du contrôleur : c’est exactement l’inversion de dépendance appliquée à l’accès aux données.'
        }
      ]
    }
  ]
});
