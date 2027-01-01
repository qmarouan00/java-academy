window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch4',
  number: 4,
  title: 'Bases de données et SQL',
  duration: '3 h 30',
  description: 'Maîtriser le serveur de base de données MySQL, les langages SQL (LDD/LMD), le moteur InnoDB, l’intégrité des données, les jointures, les privilèges et le schéma DBFSTetouan.',
  topics: [
    {
      id: 'ch4-serveur-sgbd',
      title: 'Serveur de base de données, architecture client-serveur et MySQL',
      content: `## L'essentiel

- Un **serveur de base de données** (SGBDR comme **MySQL** ou **MariaDB**) centralise le stockage, le partage concurrent, la cohérence, l’intégrité, la sécurité et la sauvegarde des données.
- Le service serveur **\`mysqld\`** écoute par défaut sur le **port TCP 3306** (localement \`localhost:3306\` ou sur une machine distante ex. \`10.18.1.1:3306\`).
- Les clients (application Java/JDBC, client CLI \`mysql\`, MySQL Workbench, phpMyAdmin, DBeaver) dialoguent avec le serveur en **SQL**.
- Commandes d’exploration indispensables en CLI : \`SHOW DATABASES;\`, \`USE nom_base;\`, \`SHOW TABLES;\`, \`DESCRIBE table;\`, \`SHOW CREATE TABLE table\\G\`.

## Rôle du serveur de base de données dans une architecture distribuée

:::diagram
dir: LR
node java "Application Java" [accent]
  sub: (JDBC / Swing)
node cli "Client CLI / Web"
  sub: (Workbench, PHP)
node mysql "Serveur MySQL" [green]
  sub: (mysqld)
  - DBFSTetouan
  - StoreDB
  - Utilisateurs & Droits

java <-> mysql : SQL (TCP 3306) | ResultSet
cli <-> mysql : SQL (TCP 3306) | ResultSet
:::

Un serveur SGBDR assure 7 missions clés vues en cours :
1. **Stockage centralisé** et **partage simultané** entre plusieurs applications ou postes.
2. **Gestion des transactions** et **intégrité** des données.
3. **Sécurité** (comptes, mots de passe, privilèges par base/table).
4. **Optimisation des performances** (index, plans d’exécution).
5. **Réplication et sauvegarde** pour survivre aux pannes.

## Connexion et commandes de base du client MySQL

\`\`\`sql
-- Connexion en ligne de commande (-h hôte, -P port, -u user, -p demande le mot de passe)
-- mysql -h localhost -P 3306 -u root -p

SELECT VERSION();
SHOW DATABASES;
USE DBFSTetouan;
SHOW TABLES;
DESCRIBE ETUDIANT;
SHOW CREATE TABLE ETUDIANT;
\`\`\`

:::exam À retenir pour l’examen
- **MySQL** est un SGBDR open source écoutant sur le **port 3306** ; passer d’un serveur local à un serveur distant ne change que l’**hôte dans l’URL JDBC**.
- Ne saisissez jamais le mot de passe directement après \`-p\` dans le terminal (\`-pmotdepasse\`) : il resterait dans l’historique du shell. Utilisez \`-p\` seul puis saisissez-le au prompt.
- Tester ses requêtes dans le client \`mysql\` ou phpMyAdmin avant de les intégrer en JDBC fait gagner un temps précieux.
:::

:::astuce Outils de TP
En environnement local de TP, **MySQL Installer**, **XAMPP** ou **WAMP** démarrent \`mysqld\` et offrent **phpMyAdmin** ou **MySQL Workbench** pour inspecter facilement les tables de \`DBFSTetouan\`.
:::

:::source Support officiel · CH4 Serveur de Base de Données (Diapos 5 & 30)
- assets/java/cours/ch4-p05-serveur-bdd.webp | Diapo 5 : Architecture serveur de base de données MySQL
- assets/java/cours/ch4-p30-manipulation.webp | Diapo 30 : Manipulation et requêtes SQL de base
:::`,
      examples: [
        {
          id: 'ch4-serveur-demo',
          title: 'Simulation d’un client CLI connecté au serveur MySQL (port 3306)',
          code: `import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    static class MiniServeurMySQL {
        private final String hote;
        private final int port;
        private final Map<String, Map<String, List<String>>> bases = new LinkedHashMap<>();
        private String baseCourante;

        MiniServeurMySQL(String hote, int port) {
            this.hote = hote;
            this.port = port;
        }

        void ajouterBase(String nom, Map<String, List<String>> tables) {
            bases.put(nom, tables);
        }

        void executerCommande(String cmd) {
            System.out.println("mysql> " + cmd);
            if (cmd.equals("SHOW DATABASES;")) {
                System.out.println("  Bases : " + bases.keySet());
            } else if (cmd.startsWith("USE ")) {
                baseCourante = cmd.substring(4, cmd.length() - 1).trim();
                System.out.println("  Database changed -> " + baseCourante);
            } else if (cmd.equals("SHOW TABLES;")) {
                System.out.println("  Tables (" + baseCourante + ") : " + bases.get(baseCourante).keySet());
            } else if (cmd.startsWith("DESCRIBE ")) {
                String table = cmd.substring(9, cmd.length() - 1).trim();
                System.out.println("  Colonnes de " + table + " : " + bases.get(baseCourante).get(table));
            }
        }

        String infoConnexion() {
            return "Connecté à mysqld://" + hote + ":" + port;
        }
    }

    public static void main(String[] args) {
        MiniServeurMySQL srv = new MiniServeurMySQL("localhost", 3306);
        Map<String, List<String>> tablesFst = new LinkedHashMap<>();
        tablesFst.put("DEPARTEMENT", List.of("idDepartement PK", "nomdep NOT NULL"));
        tablesFst.put("FILIERE", List.of("idFiliere PK", "nom NOT NULL", "fkDepartement FK"));
        tablesFst.put("ETUDIANT", List.of("idEtudiant PK", "nom", "prenom", "cne UNIQUE", "apogee UNIQUE", "fkFiliere FK"));
        srv.ajouterBase("DBFSTetouan", tablesFst);
        srv.ajouterBase("StoreDB", Map.of("Categorie", List.of("IdCat PK", "NomCat")));

        System.out.println(srv.infoConnexion());
        srv.executerCommande("SHOW DATABASES;");
        srv.executerCommande("USE DBFSTetouan;");
        srv.executerCommande("SHOW TABLES;");
        srv.executerCommande("DESCRIBE ETUDIANT;");
    }
}
`,
          expected: `Connecté à mysqld://localhost:3306
mysql> SHOW DATABASES;
  Bases : [DBFSTetouan, StoreDB]
mysql> USE DBFSTetouan;
  Database changed -> DBFSTetouan
mysql> SHOW TABLES;
  Tables (DBFSTetouan) : [DEPARTEMENT, FILIERE, ETUDIANT]
mysql> DESCRIBE ETUDIANT;
  Colonnes de ETUDIANT : [idEtudiant PK, nom, prenom, cne UNIQUE, apogee UNIQUE, fkFiliere FK]
`,
          note: 'Cette simulation pure Java reproduit la session CLI `mysql` sur le port 3306 et les commandes d’inspection `SHOW DATABASES`, `USE`, `SHOW TABLES` et `DESCRIBE`.'
        }
      ]
    },
    {
      id: 'ch4-ddl-creation',
      title: 'Langage LDD (DDL), encodage utf8mb4 et moteur InnoDB',
      content: `## L'essentiel

- Le **LDD / DDL** (*Data Definition Language*) définit la **structure** de la base : \`CREATE DATABASE\`, \`CREATE TABLE\`, \`ALTER TABLE\`, \`DROP TABLE\`, \`DROP DATABASE\`.
- Encodage recommandé : **\`CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci\`** (gère tous les accents français, l’arabe et Unicode complet ; \`_ci\` = tri insensible à la casse).
- Utilisez \`IF NOT EXISTS\` / \`IF EXISTS\` pour rendre vos scripts SQL **rejouables** sans erreur.
- **Moteur de stockage** : déclarez toujours **\`ENGINE=InnoDB\`**, seul moteur MySQL standard qui applique réellement les **clés étrangères** et les **transactions (commit/rollback)** : contrairement à **MyISAM**.

## Création de base et de tables en SQL (LDD)

\`\`\`sql
CREATE DATABASE IF NOT EXISTS DBFSTetouan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE DBFSTetouan;

CREATE TABLE IF NOT EXISTS ETUDIANT (
    idEtudiant INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    nom        VARCHAR(100) NOT NULL,
    prenom     VARCHAR(100) NOT NULL,
    email      VARCHAR(150) UNIQUE,
    cne        VARCHAR(30)  NOT NULL UNIQUE,
    apogee     VARCHAR(30)  NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Modifier une table existante (exemple TD 4 Partie 2)
ALTER TABLE ETUDIANT
    ADD COLUMN Login VARCHAR(50) NULL UNIQUE,
    ADD COLUMN PassWord VARCHAR(60) NULL;

-- Supprimer une table ou une base (irréversible !)
DROP TABLE IF EXISTS ETUDIANT_TEST;
\`\`\`

## Moteurs de stockage : InnoDB vs MyISAM

| Critère | **InnoDB** (obligatoire) | **MyISAM** (à éviter) |
|---|---|---|
| Transactions (\`commit\` / \`rollback\`) | **Oui** | Non |
| Clés étrangères (\`FOREIGN KEY\`) | **Appliquées** | Ignorées silencieusement |
| Verrouillage | **Par ligne** (bonne concurrence) | Par table entière |
| Reprise après panne | Robuste (journal de transactions) | Fragile |
| Moteur par défaut (MySQL 5.5+) | **Oui** | Non |

:::exam Pièges d’examen sur le LDD et InnoDB
- Les ordres **DDL** (\`CREATE\`, \`ALTER\`, \`DROP\`) provoquent un **commit implicite** dans MySQL : on ne peut pas annuler un \`DROP TABLE\` avec \`rollback()\`.
- En MyISAM, écrire une \`FOREIGN KEY\` dans \`CREATE TABLE\` ne provoque pas d’erreur de syntaxe, mais la contrainte est **ignorée** ! D’où l’importance d’**\`ENGINE=InnoDB\`**.
- \`utf8mb4\` doit toujours être préféré à l’ancien \`utf8\` (alias \`utf8mb3\`) de MySQL.
:::

:::piege Confusion DELETE vs DROP
\`DELETE FROM ETUDIANT\` supprime les **lignes** (LMD, annulable par \`rollback\`) mais conserve la table ; \`DROP TABLE ETUDIANT\` détruit la **structure et les données** définitivement (LDD).
:::`,
      examples: [
        {
          id: 'ch4-ddl-demo',
          title: 'Simulateur LDD : CREATE, ALTER, DROP et comparaison InnoDB / MyISAM',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    static class TableSchema {
        final String nom;
        final String moteur;
        final List<String> colonnes = new ArrayList<>();

        TableSchema(String nom, String moteur, List<String> cols) {
            this.nom = nom;
            this.moteur = moteur;
            this.colonnes.addAll(cols);
        }

        boolean supporteFK() { return "InnoDB".equalsIgnoreCase(moteur); }
        boolean supporteTransactions() { return "InnoDB".equalsIgnoreCase(moteur); }
    }

    public static void main(String[] args) {
        Map<String, TableSchema> catalogue = new LinkedHashMap<>();

        // CREATE TABLE
        TableSchema etud = new TableSchema("ETUDIANT", "InnoDB",
            List.of("idEtudiant INT PK AUTO_INCREMENT", "nom VARCHAR(100) NOT NULL", "cne VARCHAR(30) UNIQUE"));
        catalogue.put(etud.nom, etud);

        TableSchema legacy = new TableSchema("LOG_ARCHIVE", "MyISAM", List.of("id INT PK", "msg TEXT"));
        catalogue.put(legacy.nom, legacy);

        // ALTER TABLE (TD 4 Partie 2)
        catalogue.get("ETUDIANT").colonnes.add("Login VARCHAR(50) UNIQUE");
        catalogue.get("ETUDIANT").colonnes.add("PassWord VARCHAR(60)");

        for (TableSchema t : catalogue.values()) {
            System.out.println("TABLE " + t.nom + " [ENGINE=" + t.moteur + "]"
                + " | FK=" + t.supporteFK() + " | ACID=" + t.supporteTransactions());
            System.out.println("  Colonnes : " + t.colonnes);
        }

        // DROP TABLE IF EXISTS
        catalogue.remove("LOG_ARCHIVE");
        System.out.println("Tables restantes après DROP : " + catalogue.keySet());
    }
}
`,
          expected: `TABLE ETUDIANT [ENGINE=InnoDB] | FK=true | ACID=true
  Colonnes : [idEtudiant INT PK AUTO_INCREMENT, nom VARCHAR(100) NOT NULL, cne VARCHAR(30) UNIQUE, Login VARCHAR(50) UNIQUE, PassWord VARCHAR(60)]
TABLE LOG_ARCHIVE [ENGINE=MyISAM] | FK=false | ACID=false
  Colonnes : [id INT PK, msg TEXT]
Tables restantes après DROP : [ETUDIANT]
`,
          note: 'Cette simulation illustre l’évolution LDD d’une table (`CREATE`, `ALTER` comme au TD 4 Partie 2, `DROP`) et la différence fonctionnelle critique entre `InnoDB` et `MyISAM`.'
        }
      ]
    },
    {
      id: 'ch4-integrite-contraintes',
      title: 'Intégrité des données et contraintes SQL (PK, FK, UNIQUE, CHECK)',
      content: `## L'essentiel

- Le SGBD est le **dernier rempart** de la qualité des données : plusieurs clients (Java, scripts, web) peuvent accéder à la base, donc les règles essentielles doivent être déclarées dans le schéma SQL.
- **4 types d’intégrité** :
  1. **Entité** : \`PRIMARY KEY\`, \`UNIQUE\`, \`NOT NULL\` (aucun doublon de CNE ou d’APOGEE).
  2. **Domaine** : types SQL, \`CHECK (valeur BETWEEN 0 AND 20)\`, \`DEFAULT\`, \`NOT NULL\`.
  3. **Référentielle** : \`FOREIGN KEY ... REFERENCES ...\` avec \`ON DELETE\` / \`ON UPDATE\`.
  4. **Métier** : règles complexes assurées par transactions (CH6) et couche service.
- **Actions référentielles** : \`RESTRICT\` (défaut, refuse de supprimer un parent référencé), \`CASCADE\` (supprime les enfants), \`SET NULL\` (met la FK à \`NULL\`).

## Déclarer les contraintes dans le schéma

\`\`\`sql
CREATE TABLE EVALUATION (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    id_etudiant INT NOT NULL,
    id_module   INT NOT NULL,
    valeur      DECIMAL(4,2) NOT NULL,
    annee       CHAR(9) NOT NULL DEFAULT '2026-2027',
    CONSTRAINT uq_eval UNIQUE (id_etudiant, id_module, annee),
    CONSTRAINT ck_note CHECK (valeur BETWEEN 0 AND 20),
    CONSTRAINT fk_eval_etud FOREIGN KEY (id_etudiant)
        REFERENCES ETUDIANT(idEtudiant)
        ON DELETE CASCADE
        ON UPDATE RESTRICT,
    CONSTRAINT fk_eval_mod FOREIGN KEY (id_module)
        REFERENCES MODULE(idModule)
        ON DELETE RESTRICT
) ENGINE=InnoDB;
\`\`\`

## Tableau des 4 intégrités et complémentarité SGBD / Java

| Type d’intégrité | Mécanismes SQL | Exemple gestion universitaire |
|---|---|---|
| **Entité** | \`PRIMARY KEY\`, \`UNIQUE\`, \`NOT NULL\` | Deux étudiants n’ont jamais le même \`cne\` (erreur MySQL 1062) |
| **Domaine** | Types, \`CHECK\`, \`DEFAULT\`, \`NOT NULL\` | Note comprise entre \`0\` et \`20\` |
| **Référentielle** | \`FOREIGN KEY\`, \`ON DELETE / ON UPDATE\` | Une note référence un étudiant et un module existants |
| **Métier** | Transactions, couche service Java | Réaffecter les étudiants avant de supprimer une filière (TD 4 Q4) |

:::exam Contrôle SGBD vs contrôle Java
- **Côté Java** : confort utilisateur (message clair immédiat, évite un aller-retour réseau inutile).
- **Côté SGBD** : garantie absolue d’intégrité même si une autre application ou un script SQL écrit dans la base. Les deux niveaux sont **complémentaires** ; le code Java ne remplace jamais les contraintes SQL.
- \`CHECK\` est effectivement appliqué à partir de **MySQL 8.0.16** (et MariaDB 10.2.1).
:::

:::piege ON DELETE SET NULL sur colonne NOT NULL
Si une clé étrangère est déclarée \`NOT NULL\`, \`ON DELETE SET NULL\` échoue : la colonne doit autoriser \`NULL\` pour pouvoir utiliser \`SET NULL\`.
:::`,
      examples: [
        {
          id: 'ch4-integrite-demo',
          title: 'Moteur de validation des contraintes SQL (PK, UNIQUE, CHECK, FK, ON DELETE)',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    static class MiniSGBD {
        private final Map<Integer, String> etudiants = new LinkedHashMap<>(); // id -> cne
        private final List<String> notes = new ArrayList<>(); // "idEtud:module:valeur"

        void insererEtudiant(int id, String cne) {
            if (etudiants.containsKey(id)) {
                System.out.println("ERREUR PK : idEtudiant=" + id + " existe déjà.");
                return;
            }
            if (cne == null || cne.isBlank()) {
                System.out.println("ERREUR NOT NULL : cne obligatoire.");
                return;
            }
            if (etudiants.containsValue(cne)) {
                System.out.println("ERREUR 1062 UNIQUE : CNE " + cne + " déjà utilisé.");
                return;
            }
            etudiants.put(id, cne);
            System.out.println("OK INSERT ETUDIANT (" + id + ", " + cne + ")");
        }

        void insererNote(int idEtud, String module, double valeur) {
            if (!etudiants.containsKey(idEtud)) {
                System.out.println("ERREUR 1452 FK : étudiant " + idEtud + " inexistant.");
                return;
            }
            if (valeur < 0 || valeur > 20) {
                System.out.println("ERREUR CHECK : note " + valeur + " hors [0, 20].");
                return;
            }
            notes.add(idEtud + ":" + module + ":" + valeur);
            System.out.println("OK INSERT NOTE (etud=" + idEtud + ", " + module + ", " + valeur + ")");
        }

        void supprimerEtudiant(int idEtud, String modeOnDelete) {
            boolean aDesNotes = notes.stream().anyMatch(n -> n.startsWith(idEtud + ":"));
            if (aDesNotes && "RESTRICT".equals(modeOnDelete)) {
                System.out.println("ERREUR 1451 FK RESTRICT : impossible de supprimer étudiant " + idEtud + " (notes associées).");
                return;
            }
            if ("CASCADE".equals(modeOnDelete)) {
                notes.removeIf(n -> n.startsWith(idEtud + ":"));
            }
            etudiants.remove(idEtud);
            System.out.println("OK DELETE ETUDIANT " + idEtud + " (" + modeOnDelete + ") -> notes restantes : " + notes.size());
        }
    }

    public static void main(String[] args) {
        MiniSGBD db = new MiniSGBD();
        db.insererEtudiant(1, "P130045");
        db.insererEtudiant(2, "P130045"); // viole UNIQUE
        db.insererNote(1, "Java", 16.5);
        db.insererNote(1, "SQL", 24.0);   // viole CHECK
        db.insererNote(99, "Java", 12.0); // viole FK
        db.supprimerEtudiant(1, "RESTRICT");
        db.supprimerEtudiant(1, "CASCADE");
    }
}
`,
          expected: `OK INSERT ETUDIANT (1, P130045)
ERREUR 1062 UNIQUE : CNE P130045 déjà utilisé.
OK INSERT NOTE (etud=1, Java, 16.5)
ERREUR CHECK : note 24.0 hors [0, 20].
ERREUR 1452 FK : étudiant 99 inexistant.
ERREUR 1451 FK RESTRICT : impossible de supprimer étudiant 1 (notes associées).
OK DELETE ETUDIANT 1 (CASCADE) -> notes restantes : 0
`,
          note: 'Cette simulation montre les codes et réactions réels de MySQL InnoDB face aux violations de `UNIQUE` (1062), `CHECK`, `FOREIGN KEY` à l’insertion (1452) et à la suppression (`RESTRICT` 1451 vs `CASCADE`).'
        }
      ]
    },
    {
      id: 'ch4-dml-crud',
      title: 'Langage LMD (DML) : INSERT, UPDATE, DELETE et SELECT',
      content: `## L'essentiel

- Le **LMD / DML** (*Data Manipulation Language*) manipule les **enregistrements (tuples)** dans les tables :
  - **\`INSERT INTO table (col1, col2) VALUES (v1, v2)\`** : insère une ou plusieurs lignes.
  - **\`SELECT colonnes FROM table WHERE condition ORDER BY ...\`** : interroge et filtre les données.
  - **\`UPDATE table SET col = val WHERE condition\`** : met à jour les lignes ciblées.
  - **\`DELETE FROM table WHERE condition\`** : supprime les lignes ciblées.
- **Filtrage** : opérateurs \`=\`, \`<>\`, \`BETWEEN\`, \`IN\`, \`IS NULL\` / \`IS NOT NULL\`, et **\`LIKE\`** (\`%\` = 0 à n caractères, \`_\` = 1 caractère exact).
- **Agrégation** : \`COUNT(*)\`, \`AVG()\`, \`MIN()\`, \`MAX()\`, \`SUM()\` combinés à \`GROUP BY\` et \`HAVING\`.

## Syntaxe CRUD sur DBFSTetouan

\`\`\`sql
-- 1. INSERT : préciser toujours la liste des colonnes (robuste aux ALTER TABLE)
INSERT INTO ETUDIANT (nom, prenom, email, cne, apogee, fkFiliere)
VALUES ('Benali', 'Amine', 'amine@uae.ac.ma', 'P130045', '2200145', 1);

-- 2. SELECT avec filtres, LIKE et tri
SELECT idEtudiant, nom, prenom, apogee
FROM ETUDIANT
WHERE nom LIKE 'B%' AND fkFiliere = 1
ORDER BY nom ASC, prenom ASC;

-- 3. UPDATE ciblé par clé unique
UPDATE ETUDIANT
SET email = 'a.benali@uae.ac.ma'
WHERE apogee = '2200145';

-- 4. DELETE ciblé
DELETE FROM NOTE WHERE fkEtudiant = 1;

-- 5. Agrégation : moyenne par étudiant (filtrée avec HAVING)
SELECT fkEtudiant, COUNT(*) AS nb_modules, AVG(valeur_note) AS moyenne
FROM NOTE
GROUP BY fkEtudiant
HAVING AVG(valeur_note) >= 10;
\`\`\`

## Correspondance CRUD ↔ SQL ↔ JDBC

| Opération CRUD | Ordre SQL | Méthode JDBC (CH5) |
|---|---|---|
| **C**reate | \`INSERT INTO ...\` | \`executeUpdate()\` → nombre de lignes insérées |
| **R**ead | \`SELECT ...\` | \`executeQuery()\` → \`ResultSet\` |
| **U**pdate | \`UPDATE ... SET ... WHERE ...\` | \`executeUpdate()\` → nombre de lignes modifiées |
| **D**elete | \`DELETE FROM ... WHERE ...\` | \`executeUpdate()\` → nombre de lignes supprimées |

:::exam Pièges classiques en SQL
- **Oublier \`WHERE\`** dans un \`UPDATE\` ou \`DELETE\` modifie ou supprime **toutes les lignes de la table** !
- En SQL, on ne teste jamais \`col = NULL\` (toujours inconnu) : utilisez **\`IS NULL\`** ou **\`IS NOT NULL\`**.
- \`WHERE\` filtre **avant** \`GROUP BY\` ; \`HAVING\` filtre **après** l’agrégation (\`AVG\`, \`COUNT\`…).
:::

:::astuce Clause LIKE
\`WHERE nom LIKE 'Ben%'\` trouve les noms commençant par \`Ben\` ; \`LIKE '%ali%'\` trouve ceux contenant \`ali\`. C’est exactement la clause illustrée en fin de CH5.
:::`,
      examples: [
        {
          id: 'ch4-dml-demo',
          title: 'Moteur LMD en mémoire : INSERT, SELECT LIKE, UPDATE, DELETE et AVG',
          code: `import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

public class Main {
    static class LigneEtudiant {
        int id;
        String nom;
        String apogee;
        double note;

        LigneEtudiant(int id, String nom, String apogee, double note) {
            this.id = id;
            this.nom = nom;
            this.apogee = apogee;
            this.note = note;
        }
    }

    public static void main(String[] args) {
        List<LigneEtudiant> table = new ArrayList<>();
        // INSERT INTO ETUDIANT ...
        table.add(new LigneEtudiant(1, "Benali", "220010", 14.5));
        table.add(new LigneEtudiant(2, "Alami", "220011", 9.5));
        table.add(new LigneEtudiant(3, "Bennani", "220012", 16.5));

        // UPDATE ETUDIANT SET note = 11.0 WHERE apogee = '220011'
        int modifiees = 0;
        for (LigneEtudiant e : table) {
            if ("220011".equals(e.apogee)) {
                e.note = 11.0;
                modifiees++;
            }
        }
        System.out.println("UPDATE lignes affectées : " + modifiees);

        // SELECT nom, note FROM ETUDIANT WHERE nom LIKE 'Ben%' ORDER BY note DESC
        System.out.println("SELECT WHERE nom LIKE 'Ben%' ORDER BY note DESC :");
        table.stream()
            .filter(e -> e.nom.startsWith("Ben"))
            .sorted(Comparator.comparingDouble((LigneEtudiant e) -> e.note).reversed())
            .forEach(e -> System.out.printf(Locale.ROOT, "  %s (APOGEE=%s) -> %.1f%n", e.nom, e.apogee, e.note));

        // SELECT COUNT(*), AVG(note) FROM ETUDIANT
        double avg = table.stream().mapToDouble(e -> e.note).average().orElse(0.0);
        System.out.printf(Locale.ROOT, "COUNT(*) = %d | AVG(note) = %.2f%n", table.size(), avg);

        // DELETE FROM ETUDIANT WHERE apogee = '220011'
        boolean supprime = table.removeIf(e -> "220011".equals(e.apogee));
        System.out.println("DELETE apogee='220011' -> " + (supprime ? 1 : 0) + " ligne, reste " + table.size());
    }
}
`,
          expected: `UPDATE lignes affectées : 1
SELECT WHERE nom LIKE 'Ben%' ORDER BY note DESC :
  Bennani (APOGEE=220012) -> 16.5
  Benali (APOGEE=220010) -> 14.5
COUNT(*) = 3 | AVG(note) = 14.00
DELETE apogee='220011' -> 1 ligne, reste 2
`,
          note: 'Cette simulation montre l’effet exact des quatre opérations LMD (`INSERT`, `UPDATE`, `SELECT ... LIKE ... ORDER BY`, `DELETE`) ainsi que le calcul d’agrégats (`COUNT`, `AVG`).'
        }
      ]
    },
    {
      id: 'ch4-jointures-schema',
      title: 'Jointures SQL et schéma relationnel DBFSTetouan',
      content: `## L'essentiel

- Le projet fil rouge **Gestion Universitaire** repose sur la base **\`DBFSTetouan\`** (TD 3 & TD 4) composée de 8 tables reliées par clés étrangères : \`DEPARTEMENT\`, \`SERVICE\`, \`FILIERE\`, \`ETUDIANT\`, \`PROFESSEUR\`, \`ADMINISTRATEUR\`, \`MODULE\`, \`NOTE\`.
- **\`INNER JOIN\`** ne retourne que les lignes qui ont une correspondance dans les **deux** tables.
- **\`LEFT JOIN\`** retourne **toutes** les lignes de la table de gauche, même si aucune correspondance n’existe à droite (colonnes de droite à \`NULL\`).
- Les jointures permettent d’afficher un nom lisible (ex. nom de la filière ou de la catégorie dans \`StoreDB\`) au lieu d’un simple identifiant numérique \`fkFiliere\` / \`RefCategorie\`.

## Graphe relationnel simplifié de DBFSTetouan

:::diagram
dir: LR
node dept "DEPARTEMENT" [accent]
  pos: 0,0
node fil "FILIERE" [accent]
  pos: 1,0
node etud "ETUDIANT" [green]
  pos: 2,0
node note "NOTE" [amber]
  pos: 3,0
node prof "PROFESSEUR"
  pos: 0,1
node mod "MODULE"
  pos: 1,1
node srv "SERVICE" [muted]
  pos: 0,2
node admin "ADMINISTRATEUR" [muted]
  pos: 1,2

dept -> fil : 1..*
fil -> etud : 1..*
etud -> note : 1..*
dept -> prof : 1..*
fil -> mod : 1..*
prof -> mod : 1..*
mod -> note : 1..*
srv -> admin : 1..*
:::

## Requêtes avec jointures (issues des TD 4 et Examen 2026)

\`\`\`sql
-- TD 4 (GestionEtudiant) : LEFT JOIN pour afficher même les étudiants sans filière
SELECT e.idEtudiant, e.nom, e.prenom, e.apogee, f.nom AS nomFiliere
FROM ETUDIANT e
LEFT JOIN FILIERE f ON e.fkFiliere = f.idFiliere
ORDER BY e.nom, e.prenom;

-- Examen Normale 2026 (StoreDB Q4) : INNER JOIN Produit <-> Categorie
SELECT p.IdPrd, p.NomPrd, p.Prix, c.NomCat
FROM Produit p
INNER JOIN Categorie c ON p.RefCategorie = c.IdCat;

-- TD 4 Q4 : suppression des notes de tous les modules d'une filière (DELETE avec JOIN)
DELETE n FROM NOTE n
INNER JOIN MODULE m ON n.fkModule = m.idModule
WHERE m.fkFiliere = ?;
\`\`\`

| Type de jointure | Lignes conservées | Exemple d’usage |
|---|---|---|
| \`INNER JOIN\` | Uniquement les paires appariées | Notes d’un étudiant avec le nom du module |
| \`LEFT JOIN\` | Toute la table gauche + correspondances droites (\`NULL\` sinon) | Tous les étudiants, même non encore affectés à une filière |

:::exam Question classique d’examen
À l’Examen Normale 2026 (Q4 \`loadproduct()\`), on demande d’afficher **le nom de la catégorie au lieu de son \`RefCategorie\`** : la solution attendue est un \`SELECT p.IdPrd, p.NomPrd, p.Prix, c.NomCat FROM Produit p INNER JOIN Categorie c ON p.RefCategorie = c.IdCat\`.
:::

:::piege Produit cartésien involontaire
Écrire \`FROM ETUDIANT, FILIERE\` sans clause \`WHERE\` ni \`ON\` produit le **produit cartésien** (N × M lignes). Préférez toujours la syntaxe explicite \`JOIN ... ON ...\`.
:::`,
      examples: [
        {
          id: 'ch4-jointures-demo',
          title: 'Simulation INNER JOIN vs LEFT JOIN sur ETUDIANT et FILIERE',
          code: `import java.util.List;
import java.util.Map;

public class Main {
    record Filiere(int id, String nom) {}
    record Etudiant(int id, String nom, Integer fkFiliere) {}

    public static void main(String[] args) {
        Map<Integer, Filiere> filieres = Map.of(
            1, new Filiere(1, "IIDL"),
            2, new Filiere(2, "SMI")
        );
        List<Etudiant> etudiants = List.of(
            new Etudiant(1, "Amine Benali", 1),
            new Etudiant(2, "Sara Alami", 2),
            new Etudiant(3, "Youssef Idrissi", null) // pas encore affecté
        );

        System.out.println("=== INNER JOIN ETUDIANT <-> FILIERE ===");
        for (Etudiant e : etudiants) {
            if (e.fkFiliere != null && filieres.containsKey(e.fkFiliere)) {
                System.out.println("  " + e.nom + " -> " + filieres.get(e.fkFiliere).nom());
            }
        }

        System.out.println("=== LEFT JOIN ETUDIANT -> FILIERE ===");
        for (Etudiant e : etudiants) {
            Filiere f = (e.fkFiliere == null) ? null : filieres.get(e.fkFiliere);
            String nomFiliere = (f != null) ? f.nom() : "NULL";
            System.out.println("  " + e.nom + " -> " + nomFiliere);
        }
    }
}
`,
          expected: `=== INNER JOIN ETUDIANT <-> FILIERE ===
  Amine Benali -> IIDL
  Sara Alami -> SMI
=== LEFT JOIN ETUDIANT -> FILIERE ===
  Amine Benali -> IIDL
  Sara Alami -> SMI
  Youssef Idrissi -> NULL
`,
          note: 'Avec `INNER JOIN`, Youssef Idrissi (`fkFiliere = null`) est exclu ; avec `LEFT JOIN` (utilisé dans `GestionEtudiant.java` du TD 4), il apparaît avec `nomFiliere = NULL`.'
        }
      ]
    },
    {
      id: 'ch4-admin-scripts',
      title: 'Administration MySQL : utilisateurs, privilèges et sauvegarde',
      content: `## L'essentiel

- **Principe du moindre privilège** : l’application Java ne doit **jamais** se connecter avec \`root\` en production. Créez un compte applicatif dédié (\`'app_java'@'localhost'\`) limité à \`SELECT, INSERT, UPDATE, DELETE\` (jamais \`DROP\`, \`ALTER\` ou \`CREATE\`).
- Un compte MySQL s’identifie par le couple **\`'utilisateur'@'hôte'\`** : évitez l’hôte générique \`'%'\` (toutes machines) avec des droits larges.
- **Scripts \`.sql\`** : regrouper \`CREATE TABLE\` et \`INSERT\` dans un fichier versionné sous Git et l’exécuter avec \`SOURCE fichier.sql;\` ou \`mysql -u root -p < fichier.sql\`.
- **Sauvegarde / restauration** : **\`mysqldump\`** exporte la structure et les données vers un fichier \`.sql\` avant toute opération risquée.

## Gestion des comptes et des privilèges

\`\`\`sql
-- Créer un compte dédié à l'application Java
CREATE USER 'app_java'@'localhost'
  IDENTIFIED BY 'Mot_de_passe_fort_2026';

-- Accorder uniquement les droits LMD sur DBFSTetouan
GRANT SELECT, INSERT, UPDATE, DELETE
  ON DBFSTetouan.*
  TO 'app_java'@'localhost';

-- Inspecter ou retirer un droit
SHOW GRANTS FOR 'app_java'@'localhost';
REVOKE DELETE ON DBFSTetouan.* FROM 'app_java'@'localhost';
DROP USER 'app_java'@'localhost';
\`\`\`

## Scripts SQL et sauvegarde mysqldump

\`\`\`bash
# Exécuter un script de schéma depuis le terminal
mysql -u root -p < DBFSTetouan.sql

# Exporter (sauvegarder) toute la base
mysqldump -u root -p DBFSTetouan > sauvegarde_dbfst.sql

# Restaurer une sauvegarde
mysql -u root -p DBFSTetouan < sauvegarde_dbfst.sql
\`\`\`

:::exam Pourquoi le moindre privilège est vital pour la sécurité (lien CH6)
Si une application subit une **injection SQL** (CH6) alors qu’elle se connecte avec \`root\`, l’attaquant peut exécuter \`DROP TABLE\` ou lire d’autres bases. Avec un compte limité à \`SELECT, INSERT, UPDATE, DELETE\` sur une seule base, le rayon d’impact est fortement réduit.
:::

:::piege Identifiants en dur dans Git
Ne mettez jamais le mot de passe de production en clair dans \`Connexion.java\` poussé sur GitHub : externalisez-le dans un fichier de configuration (\`.properties\`) ou une variable d’environnement exclu par \`.gitignore\`.
:::`,
      examples: [
        {
          id: 'ch4-admin-demo',
          title: 'Contrôleur de privilèges MySQL (principe du moindre privilège)',
          code: `import java.util.EnumSet;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

public class Main {
    enum Privilege { SELECT, INSERT, UPDATE, DELETE, CREATE, DROP }

    static class ServeurDroits {
        private final Map<String, Set<Privilege>> comptes = new HashMap<>();

        void createUser(String compte) {
            comptes.put(compte, EnumSet.noneOf(Privilege.class));
        }

        void grant(String compte, Privilege... privs) {
            for (Privilege p : privs) comptes.get(compte).add(p);
        }

        void revoke(String compte, Privilege p) {
            comptes.get(compte).remove(p);
        }

        void tester(String compte, Privilege action, String requete) {
            boolean autorise = comptes.getOrDefault(compte, Set.of()).contains(action);
            System.out.println("[" + compte + "] " + requete + " -> " + (autorise ? "AUTORISÉ" : "REFUSÉ (Access denied)"));
        }
    }

    public static void main(String[] args) {
        ServeurDroits srv = new ServeurDroits();
        srv.createUser("root@localhost");
        srv.grant("root@localhost", Privilege.values());

        srv.createUser("app_java@localhost");
        srv.grant("app_java@localhost", Privilege.SELECT, Privilege.INSERT, Privilege.UPDATE, Privilege.DELETE);

        srv.tester("app_java@localhost", Privilege.SELECT, "SELECT * FROM ETUDIANT");
        srv.tester("app_java@localhost", Privilege.DROP, "DROP TABLE ETUDIANT");

        srv.revoke("app_java@localhost", Privilege.DELETE);
        srv.tester("app_java@localhost", Privilege.DELETE, "DELETE FROM ETUDIANT WHERE id=1");
        srv.tester("root@localhost", Privilege.DROP, "DROP TABLE TEST_TEMP");
    }
}
`,
          expected: `[app_java@localhost] SELECT * FROM ETUDIANT -> AUTORISÉ
[app_java@localhost] DROP TABLE ETUDIANT -> REFUSÉ (Access denied)
[app_java@localhost] DELETE FROM ETUDIANT WHERE id=1 -> REFUSÉ (Access denied)
[root@localhost] DROP TABLE TEST_TEMP -> AUTORISÉ
`,
          note: 'Le compte applicatif `app_java@localhost` reçoit uniquement les droits LMD nécessaires (`GRANT`) et voit toute tentative de `DROP` bloquée par le SGBD ; `REVOKE` retire un privilège précis.'
        }
      ]
    },
    {
      id: 'ch4-td-examen',
      title: 'TD 3, TD 4 et examens : schémas DBFSTetouan, StoreDB et User/Connect',
      content: `## L'essentiel

- **TD 3 (Q1)** : créer la base **\`DBFSTetouan\`** avec ses 8 tables (\`DEPARTEMENT\`, \`SERVICE\`, \`FILIERE\`, \`ETUDIANT\`, \`PROFESSEUR\`, \`ADMINISTRATEUR\`, \`MODULE\`, \`NOTE\`), leurs clés primaires \`AUTO_INCREMENT\`, clés uniques (\`cne\`, \`apogee\`) et clés étrangères.
- **TD 4 (Partie 2)** : étendre les tables d’acteurs (\`ALTER TABLE ... ADD COLUMN Login, PassWord, ConnectionNbr, DerniereConnexion\`) ou créer \`COMPTE_UTILISATEUR\`.
- **Examen Normale 2026 (\`StoreDB\`)** : 2 tables liées \`Categorie(IdCat, NomCat)\` et \`Produit(IdPrd, NomPrd, Prix, RefCategorie FK)\`.
- **Examen Rattrapage 2026** : 2 tables liées \`User(IDUser, NomComplet, Login, Passwd, Email, Telephone, Adresse)\` et \`Connect(IDConnect, IDUser FK, DateConnect, HeureConnect)\`.

## Ordre de création des tables (règle des dépendances FK)

Pour exécuter un script SQL sans erreur de clé étrangère, il faut **toujours créer les tables parentes avant les tables enfants** :

1. \`DEPARTEMENT\` et \`SERVICE\` (aucune clé étrangère)
2. \`FILIERE\` (référence \`DEPARTEMENT\`), \`PROFESSEUR\` (référence \`DEPARTEMENT\`), \`ADMINISTRATEUR\` (référence \`SERVICE\`)
3. \`ETUDIANT\` (référence \`FILIERE\`), \`MODULE\` (référence \`FILIERE\` et \`PROFESSEUR\`)
4. \`NOTE\` (référence \`ETUDIANT\` et \`MODULE\`)

## Extrait corrigé : Schémas d’examen 2026

\`\`\`sql
-- Examen Normale 2026 : StoreDB
CREATE TABLE Categorie (
    IdCat  INT AUTO_INCREMENT PRIMARY KEY,
    NomCat VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE Produit (
    IdPrd        INT AUTO_INCREMENT PRIMARY KEY,
    NomPrd       VARCHAR(100) NOT NULL,
    Prix         DOUBLE NOT NULL CHECK (Prix >= 0),
    RefCategorie INT NOT NULL,
    FOREIGN KEY (RefCategorie) REFERENCES Categorie(IdCat)
) ENGINE=InnoDB;

-- Examen Rattrapage 2026 : Contrôle d'accès
CREATE TABLE User (
    IDUser     INT AUTO_INCREMENT PRIMARY KEY,
    NomComplet VARCHAR(150) NOT NULL,
    Login      VARCHAR(50)  NOT NULL UNIQUE,
    Passwd     VARCHAR(100) NOT NULL,
    Email      VARCHAR(100),
    Telephone  VARCHAR(20),
    Adresse    VARCHAR(200)
) ENGINE=InnoDB;

CREATE TABLE Connect (
    IDConnect    INT AUTO_INCREMENT PRIMARY KEY,
    IDUser       INT NOT NULL,
    DateConnect  DATE NOT NULL,
    HeureConnect TIME NOT NULL,
    FOREIGN KEY (IDUser) REFERENCES User(IDUser)
) ENGINE=InnoDB;
\`\`\`

:::exam Astuce d’examen pour l’ordre de suppression (DROP / DELETE)
L’ordre de suppression est l’**inverse exact** de l’ordre de création : pour supprimer une filière au TD 4 Q4, on supprime d’abord dans \`NOTE\`, puis dans \`MODULE\`, et enfin dans \`FILIERE\`.
:::

:::source Énoncé officiel · TD 3 Java (BDD & JDBC)
- assets/java/tds/td3-java.webp | Feuille officielle du TD N°3 Java (Base de données & JDBC)
:::`,
      examples: [
        {
          id: 'ch4-td-examen-demo',
          title: 'Vérificateur d’ordre de création et de suppression du schéma DBFSTetouan',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class Main {
    static List<String> ordreCreation(Map<String, List<String>> deps) {
        List<String> ordre = new ArrayList<>();
        Set<String> creees = new LinkedHashSet<>();
        while (ordre.size() < deps.size()) {
            for (Map.Entry<String, List<String>> e : deps.entrySet()) {
                if (!creees.contains(e.getKey()) && creees.containsAll(e.getValue())) {
                    creees.add(e.getKey());
                    ordre.add(e.getKey());
                }
            }
        }
        return ordre;
    }

    public static void main(String[] args) {
        Map<String, List<String>> dbfst = new LinkedHashMap<>();
        dbfst.put("NOTE", List.of("ETUDIANT", "MODULE"));
        dbfst.put("MODULE", List.of("FILIERE", "PROFESSEUR"));
        dbfst.put("ETUDIANT", List.of("FILIERE"));
        dbfst.put("FILIERE", List.of("DEPARTEMENT"));
        dbfst.put("PROFESSEUR", List.of("DEPARTEMENT"));
        dbfst.put("ADMINISTRATEUR", List.of("SERVICE"));
        dbfst.put("DEPARTEMENT", List.of());
        dbfst.put("SERVICE", List.of());

        List<String> creation = ordreCreation(dbfst);
        System.out.println("Ordre valide de CREATE TABLE (DBFSTetouan) :");
        for (int i = 0; i < creation.size(); i++) {
            System.out.println("  " + (i + 1) + ". " + creation.get(i));
        }

        List<String> suppression = new ArrayList<>(creation);
        java.util.Collections.reverse(suppression);
        System.out.println("Ordre valide de DROP TABLE : " + suppression);
    }
}
`,
          expected: `Ordre valide de CREATE TABLE (DBFSTetouan) :
  1. DEPARTEMENT
  2. SERVICE
  3. FILIERE
  4. PROFESSEUR
  5. ADMINISTRATEUR
  6. MODULE
  7. ETUDIANT
  8. NOTE
Ordre valide de DROP TABLE : [NOTE, ETUDIANT, MODULE, ADMINISTRATEUR, PROFESSEUR, FILIERE, SERVICE, DEPARTEMENT]
`,
          note: 'Un tri topologique sur les clés étrangères de `DBFSTetouan` garantit l’ordre exact de création des 8 tables (parents avant enfants) et l’ordre inverse pour la suppression.'
        }
      ]
    }
  ]
});
