window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch6',
  number: 6,
  title: 'Transactions et sécurité',
  duration: '4 h 00',
  description: 'Garantir la cohérence des données (ACID, commit/rollback, Savepoint) et sécuriser les applications JDBC contre les injections SQL (PreparedStatement, liste blanche, BCrypt, audit de code).',
  topics: [
    {
      id: 'ch6-transactions-acid',
      title: 'Transactions SQL, propriétés ACID et mode auto-commit',
      content: `## L'essentiel

- Une **transaction** est une **unité logique indivisible** regroupant un ou plusieurs ordres SQL : soit **tout est validé** (\`commit\`), soit **tout est annulé** (\`rollback\`).
- **Propriétés ACID** :
  - **A : Atomicité** : tout ou rien (si la 2e requête échoue, la 1re est annulée).
  - **C : Cohérence** : la base passe d’un état valide à un autre état valide (contraintes respectées).
  - **I : Isolation** : deux transactions concurrentes ne se perturbent pas de façon incontrôlée.
  - **D : Durabilité** : après \`commit()\`, les données survivent à une panne grâce au journal d’**InnoDB**.
- **Par défaut en JDBC**, \`autoCommit\` vaut **\`true\`** : chaque instruction SQL est validée immédiatement. Pour grouper plusieurs opérations, on désactive l’auto-commit avec \`conn.setAutoCommit(false)\`.

## Pourquoi désactiver l’auto-commit ?

| Mode | Comportement | Conséquence si l’opération 2 échoue |
|---|---|---|
| \`autoCommit = true\` (défaut) | Chaque requête SQL fait son propre \`commit\` immédiat | L’opération 1 reste en base : **données incohérentes** ! |
| \`autoCommit = false\` (transaction manuelle) | Les requêtes restent en attente jusqu’à \`commit()\` ou \`rollback()\` | \`rollback()\` annule l’opération 1 : **intégrité préservée** |

Trois raisons majeures vues en cours (slide 91) pour gérer manuellement les transactions :
1. **Maintenir l’intégrité métier** (ex. supprimer les notes d’un étudiant puis l’étudiant ; virement bancaire débit + crédit).
2. **Améliorer les performances** lors d’insertions massives (un seul \`commit\` à la fin d’un lot).
3. **Gérer des opérations multi-tables** atomiques.

:::exam Conditions indispensables côté MySQL
- Les tables doivent utiliser le moteur **\`ENGINE=InnoDB\`** (le moteur \`MyISAM\` ignore les transactions !).
- Les ordres **DDL** (\`CREATE\`, \`ALTER\`, \`DROP\`) déclenchent un **commit implicite** dans MySQL et terminent la transaction en cours.
- Toutes les requêtes d’une même transaction doivent s’exécuter sur la **même instance \`Connection\`**.
:::

:::piege Erreur fréquente : deux connexions distinctes
Appeler \`Connexion.getConnexion()\` à l’intérieur de chaque sous-méthode ouvre une **nouvelle connexion** indépendante : un \`rollback()\` sur la première connexion n’annule pas ce qui a été fait sur la seconde ! Passez la \`Connection\` en paramètre.
:::

:::source Support officiel · CH6 Transactions & Sécurité (Diapo 3)
- assets/java/cours/ch6-p03-transactions.webp | Diapo 3 : Gestion des transactions JDBC (ACID, commit/rollback)
:::`,
      examples: [
        {
          id: 'ch6-acid-demo',
          title: 'Comparaison autoCommit=true vs transaction atomique sur un virement / transfert',
          code: `import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    static void executerSansTransaction(Map<String, Integer> comptes, String src, String dst, int montant, boolean panne) {
        comptes.put(src, comptes.get(src) - montant); // validé immédiatement (autoCommit=true)
        if (panne) {
            System.out.println("[autoCommit=true] Panne après débit ! État incohérent : " + comptes);
            return;
        }
        comptes.put(dst, comptes.get(dst) + montant);
    }

    static void executerAvecTransaction(Map<String, Integer> comptes, String src, String dst, int montant, boolean panne) {
        Map<String, Integer> snapshot = new LinkedHashMap<>(comptes); // journal avant transaction
        try {
            comptes.put(src, comptes.get(src) - montant);
            if (panne) throw new IllegalStateException("Erreur réseau SGBD pendant le crédit");
            comptes.put(dst, comptes.get(dst) + montant);
            System.out.println("[Transaction] COMMIT réussi : " + comptes);
        } catch (RuntimeException e) {
            comptes.clear();
            comptes.putAll(snapshot); // ROLLBACK intégral
            System.out.println("[Transaction] ROLLBACK (" + e.getMessage() + ") -> état intact : " + comptes);
        }
    }

    public static void main(String[] args) {
        Map<String, Integer> c1 = new LinkedHashMap<>();
        c1.put("Caisse_A", 1000);
        c1.put("Caisse_B", 500);
        executerSansTransaction(c1, "Caisse_A", "Caisse_B", 300, true);

        Map<String, Integer> c2 = new LinkedHashMap<>();
        c2.put("Caisse_A", 1000);
        c2.put("Caisse_B", 500);
        executerAvecTransaction(c2, "Caisse_A", "Caisse_B", 300, true);
        executerAvecTransaction(c2, "Caisse_A", "Caisse_B", 300, false);
    }
}
`,
          expected: `[autoCommit=true] Panne après débit ! État incohérent : {Caisse_A=700, Caisse_B=500}
[Transaction] ROLLBACK (Erreur réseau SGBD pendant le crédit) -> état intact : {Caisse_A=1000, Caisse_B=500}
[Transaction] COMMIT réussi : {Caisse_A=700, Caisse_B=800}
`,
          note: 'Sans transaction (`autoCommit=true`), 300 DH disparaissent en cas de panne entre débit et crédit. Avec une transaction ACID, le `ROLLBACK` restaure la somme constante de 1500 DH.'
        }
      ]
    },
    {
      id: 'ch6-commit-rollback',
      title: 'Transactions JDBC : setAutoCommit(false), commit() et rollback()',
      content: `## L'essentiel

- Le **patron officiel JDBC** pour une transaction fiable (slide 94 et TD 4 Q4) comporte **4 étapes** :
  1. \`cnx.setAutoCommit(false);\` pour ouvrir la transaction.
  2. Exécuter toutes les requêtes sur la **même \`Connection\`**, puis appeler \`cnx.commit();\` si tout réussit.
  3. Dans le \`catch (SQLException e)\`, appeler \`cnx.rollback();\` pour tout annuler.
  4. Dans le \`finally\`, restaurer \`cnx.setAutoCommit(true);\` avant de rendre ou fermer la connexion.
- **Cas réel du TD 4 (Q4)** :
  - Suppression atomique d’un étudiant (\`DELETE FROM NOTE WHERE fkEtudiant=?\` puis \`DELETE FROM ETUDIANT WHERE idEtudiant=?\`).
  - Suppression atomique d’une filière après vérification qu’aucun étudiant n’y est inscrit (\`DELETE NOTE\` via \`JOIN MODULE\`, \`DELETE MODULE\`, \`DELETE FILIERE\`).

## Patron JDBC officiel (TD 4 : GestionEtudiant.supprimer)

\`\`\`java
try (Connection cn = Connexion.getConnexion()) {
    cn.setAutoCommit(false);                                  // 1. début transaction
    try {
        int idEtudiant;
        try (PreparedStatement ps = cn.prepareStatement(
                "SELECT idEtudiant FROM ETUDIANT WHERE apogee=?")) {
            ps.setString(1, apogee);
            try (ResultSet r = ps.executeQuery()) {
                if (!r.next()) throw new SQLException("Étudiant introuvable.");
                idEtudiant = r.getInt(1);
            }
        }
        try (PreparedStatement ps = cn.prepareStatement("DELETE FROM NOTE WHERE fkEtudiant=?")) {
            ps.setInt(1, idEtudiant);
            ps.executeUpdate();
        }
        try (PreparedStatement ps = cn.prepareStatement("DELETE FROM ETUDIANT WHERE idEtudiant=?")) {
            ps.setInt(1, idEtudiant);
            ps.executeUpdate();
        }
        cn.commit();                                          // 2. validation globale
    } catch (SQLException e) {
        cn.rollback();                                        // 3. annulation complète
        throw e;
    } finally {
        cn.setAutoCommit(true);                               // 4. retour au mode normal
    }
}
\`\`\`

## Diagramme de décision d’une transaction

:::diagram
dir: LR
node start "setAutoCommit(false)" [accent]
node op1 "Opération 1"
node op2 "Opération 2"
node ok "commit()" [green]
node ko "rollback()" [red]
node fin "finally" [muted]
  sub: setAutoCommit(true)

start -> op1
op1 -> op2
op2 -> ok : Succès
op2 -> ko : Erreur
ok -> fin
ko -> fin
:::

:::exam À retenir pour l’examen
- Mémorisez la structure exacte \`setAutoCommit(false)\` / \`try { ... commit(); } catch { rollback(); } finally { setAutoCommit(true); }\` : elle tombe directement au TD 4 Q4 et à l’Examen \`StoreDB\` Q3.
- Vérifiez la règle métier **avant** la suppression d’une filière : \`SELECT COUNT(*) FROM ETUDIANT WHERE fkFiliere=?\` doit valoir \`0\`, sinon on refuse et on demande de réaffecter les étudiants.
:::

:::piege Exception dans rollback()
\`cn.rollback()\` peut lui-même lever \`SQLException\` si la connexion réseau est coupée : protégez-le ou déclarez la méthode \`throws SQLException\` comme dans le patron ci-dessus.
:::`,
      examples: [
        {
          id: 'ch6-commit-rollback-demo',
          title: 'Simulation TD 4 Q4 : suppression transactionnelle étudiant/notes et filière/modules',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    static class MiniDBFST {
        Map<Integer, String> filieres = new LinkedHashMap<>();
        Map<Integer, Integer> etudiantsFiliere = new LinkedHashMap<>(); // idEtud -> fkFiliere
        Map<Integer, Integer> modulesFiliere = new LinkedHashMap<>();   // idMod -> fkFiliere
        List<String> notes = new ArrayList<>();                         // "idEtud:idMod"

        void supprimerFiliereTransaction(int idFiliere, boolean simulerErreurFin) {
            long nbEtud = etudiantsFiliere.values().stream().filter(f -> f == idFiliere).count();
            if (nbEtud > 0) {
                System.out.println("Refus métier : filière #" + idFiliere + " a encore " + nbEtud + " étudiant(s) inscrit(s).");
                return;
            }
            // setAutoCommit(false) -> sauvegarde état
            var snapFil = new LinkedHashMap<>(filieres);
            var snapMod = new LinkedHashMap<>(modulesFiliere);
            var snapNot = new ArrayList<>(notes);
            try {
                List<Integer> mods = modulesFiliere.entrySet().stream()
                    .filter(e -> e.getValue() == idFiliere).map(Map.Entry::getKey).toList();
                notes.removeIf(n -> mods.contains(Integer.parseInt(n.split(":")[1])));
                mods.forEach(modulesFiliere::remove);
                if (simulerErreurFin) throw new IllegalStateException("Panne SQL avant DELETE FILIERE");
                filieres.remove(idFiliere);
                System.out.println("COMMIT : filière #" + idFiliere + ", ses modules et leurs notes supprimés.");
            } catch (RuntimeException e) {
                filieres = snapFil;
                modulesFiliere = snapMod;
                notes = snapNot;
                System.out.println("ROLLBACK (" + e.getMessage() + ") -> filières=" + filieres.keySet()
                    + ", modules=" + modulesFiliere.keySet() + ", notes=" + notes.size());
            }
        }
    }

    public static void main(String[] args) {
        MiniDBFST db = new MiniDBFST();
        db.filieres.put(1, "IIDL");
        db.filieres.put(2, "Ancienne_Filiere");
        db.etudiantsFiliere.put(10, 1);
        db.modulesFiliere.put(100, 2);
        db.notes.add("10:100");

        db.supprimerFiliereTransaction(1, false); // bloquée : étudiant encore inscrit
        db.supprimerFiliereTransaction(2, true);  // panne -> rollback intégral
        db.supprimerFiliereTransaction(2, false); // succès -> commit
        System.out.println("État final -> filières=" + db.filieres + ", modules=" + db.modulesFiliere + ", notes=" + db.notes);
    }
}
`,
          expected: `Refus métier : filière #1 a encore 1 étudiant(s) inscrit(s).
ROLLBACK (Panne SQL avant DELETE FILIERE) -> filières=[1, 2], modules=[100], notes=1
COMMIT : filière #2, ses modules et leurs notes supprimés.
État final -> filières={1=IIDL}, modules={}, notes=[]
`,
          note: 'Fidèle à `GestionFiliere.supprimer()` du TD 4 (Q4) : vérification préalable des étudiants inscrits, puis suppression transactionnelle dans l’ordre `NOTE` → `MODULE` → `FILIERE` avec `rollback()` complet en cas d’échec.'
        }
      ]
    },
    {
      id: 'ch6-savepoints',
      title: 'Points de sauvegarde (Savepoint) et annulation partielle',
      content: `## L'essentiel

- Un **\`Savepoint\`** (\`java.sql.Savepoint\`) pose un **repère intermédiaire** à l’intérieur d’une transaction ouverte (\`autoCommit = false\`).
- Il permet d’annuler **uniquement** les opérations effectuées **après** le repère, tout en **conservant** celles effectuées avant.
- **3 méthodes clés sur \`Connection\`** (slides 95–97 du cours) :
  - \`Savepoint sp = cnx.setSavepoint("nom");\` : crée un point de sauvegarde nommé.
  - \`cnx.rollback(sp);\` : annule tout ce qui a été exécuté **depuis \`sp\`**, sans annuler ce qui précède \`sp\`.
  - \`cnx.releaseSavepoint(sp);\` : supprime le repère devenu inutile.
- Il faut ensuite appeler **\`cnx.commit()\`** pour valider définitivement les opérations conservées.

## Exemple du cours : inscription conservée malgré l’échec de la note initiale

\`\`\`java
cnx.setAutoCommit(false);
try {
    insererInscription(cnx);                           // étape principale (à conserver)
    Savepoint sp = cnx.setSavepoint("avantNote");      // repère logique

    try {
        insererNoteInitiale(cnx);                      // étape secondaire optionnelle
    } catch (SQLException e) {
        cnx.rollback(sp);                              // annule SEULEMENT depuis sp
    }

    cnx.commit();                                      // valide l'inscription conservée !
} catch (SQLException e) {
    cnx.rollback();                                    // échec critique -> annulation totale
    throw e;
} finally {
    cnx.setAutoCommit(true);
}
\`\`\`

## rollback() total vs rollback(Savepoint)

| Appel | Effet sur la transaction | État de la transaction après l’appel |
|---|---|---|
| \`cnx.rollback()\` | Annule **toutes** les opérations depuis le début | Transaction terminée |
| \`cnx.rollback(sp)\` | Annule **uniquement** les opérations après \`sp\` | Transaction **toujours active** (nécessite \`commit()\` ou \`rollback()\` final) |
| \`cnx.releaseSavepoint(sp)\` | Libère le repère (et ceux créés après lui) | Transaction toujours active |

:::exam Piège d’examen sur Savepoint
\`cnx.rollback(sp)\` **ne valide pas** la transaction ! Si vous oubliez d’appeler \`cnx.commit()\` après \`cnx.rollback(sp)\`, les opérations antérieures au point de sauvegarde ne seront jamais enregistrées en base.
:::

:::astuce Attention à la signature JDBC
En JDBC standard, \`rollback\` prend l’objet **\`Savepoint\`** (\`cnx.rollback(sp)\`), et non une \`String\` (le nom est passé lors de \`cnx.setSavepoint("avantNote")\`).
:::`,
      examples: [
        {
          id: 'ch6-savepoint-demo',
          title: 'Simulation Savepoint : conserver l’inscription et annuler une note invalide',
          code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    static class MiniTxManager {
        private final List<String> baseValidee = new ArrayList<>();
        private List<String> tampon = new ArrayList<>();
        private int indexSavepoint = -1;

        void begin() {
            tampon = new ArrayList<>(baseValidee);
            indexSavepoint = -1;
        }

        void executer(String action) {
            tampon.add(action);
            System.out.println("  SQL en cours : " + action);
        }

        void setSavepoint(String nom) {
            indexSavepoint = tampon.size();
            System.out.println("  SAVEPOINT '" + nom + "' posé (taille=" + indexSavepoint + ")");
        }

        void rollbackToSavepoint(String nom) {
            tampon = new ArrayList<>(tampon.subList(0, indexSavepoint));
            System.out.println("  ROLLBACK TO SAVEPOINT '" + nom + "' -> opérations annulées après repère");
        }

        void commit() {
            baseValidee.clear();
            baseValidee.addAll(tampon);
            System.out.println("  COMMIT final -> base : " + baseValidee);
        }
    }

    public static void main(String[] args) {
        MiniTxManager tx = new MiniTxManager();
        tx.begin();
        tx.executer("INSERT INSCRIPTION(etud=E001, mod=Java)");
        tx.setSavepoint("avantNote");

        try {
            tx.executer("INSERT NOTE(etud=E001, valeur=25.0)");
            throw new IllegalArgumentException("Violation CHECK (note > 20)");
        } catch (IllegalArgumentException e) {
            System.out.println("  Erreur étape secondaire : " + e.getMessage());
            tx.rollbackToSavepoint("avantNote");
        }

        tx.commit();
    }
}
`,
          expected: `  SQL en cours : INSERT INSCRIPTION(etud=E001, mod=Java)
  SAVEPOINT 'avantNote' posé (taille=1)
  SQL en cours : INSERT NOTE(etud=E001, valeur=25.0)
  Erreur étape secondaire : Violation CHECK (note > 20)
  ROLLBACK TO SAVEPOINT 'avantNote' -> opérations annulées après repère
  COMMIT final -> base : [INSERT INSCRIPTION(etud=E001, mod=Java)]
`,
          note: 'L’annulation partielle `rollback(sp)` efface uniquement l’insertion de la note invalide après `avantNote`, permettant au `commit()` final de sauvegarder l’inscription.'
        }
      ]
    },
    {
      id: 'ch6-injection-sql',
      title: 'Injection SQL : anatomie et types d’attaques',
      content: `## L'essentiel

- Une **injection SQL (SQLi)** survient lorsqu’une saisie utilisateur est **concaténée** directement dans une chaîne SQL (\`+\` avec \`Statement\`), permettant à l’attaquant d’altérer la structure de la requête.
- **Cause racine** : le SGBD ne distingue plus le **code SQL** écrit par le développeur des **données** fournies par l’utilisateur.
- **Les 3 attaques emblématiques du cours (Service Scolarité / APOGEE, FST Tétouan)** :
  1. **Attaque 1 (compte connu sans mot de passe)** : login = \`admin' -- \` → le commentaire \`-- \` neutralise la vérification du mot de passe.
  2. **Attaque 2 (connexion Admin sans connaître le login)** : login = \`' OR '1'='1' -- \` ou \`' OR true = true -- \` → la condition \`WHERE\` devient toujours vraie.
  3. **Attaque 3 (destruction de données)** : \`'; DROP TABLE utilisateur; -- \` → tente d’exécuter une seconde instruction destructrice.
- Autres variantes OWASP Top 10 : **extraction par \`UNION SELECT\`**, **injection aveugle (*blind*, ex. \`SLEEP(5)\`)**, et **fuite d’informations par messages d’erreur SQL**.

## Anatomie d’un code Java vulnérable

\`\`\`java
// DANGER : CODE VULNÉRABLE À L'INJECTION SQL !
String sql = "SELECT * FROM utilisateur "
           + "WHERE login = '" + login + "' AND mdp = '" + mdp + "'";
Statement st = cnx.createStatement();
ResultSet rs = st.executeQuery(sql);
if (rs.next()) {
    // Accès accordé à tort !
}
\`\`\`

:::diagram
dir: TB
node input "Saisie hostile" [amber]
  sub: login = admin' --   (ou mdp = ' OR '1'='1)
node query "Requête SQL générée" [red]
  sub: WHERE login = 'admin' -- ' AND mdp = '...'
  note: -- commente le mot de passe !
node exec "Exécution SGBD" [red]
  sub: Test du mot de passe ignoré → ACCÈS ACCORDÉ

input -> query : concaténation (+)
query -> exec : exécution directe
:::

## Panorama des 5 types d’attaques (slide 122 du cours)

| Technique | Exemple de saisie malveillante | Conséquence |
|---|---|---|
| **Contournement d’authentification** | \`' OR '1'='1\` ou \`admin' -- \` | Accès sans connaître le mot de passe |
| **Extraction \`UNION\`** | \`' UNION SELECT login, mdp FROM utilisateur -- \` | Fuite de colonnes/tables sensibles |
| **Injection aveugle (*blind*)** | \`' AND SLEEP(5) -- \` | Déduction bit par bit par temps de réponse |
| **Destruction (requêtes empilées)** | \`'; DROP TABLE etudiant; -- \` | Suppression de table (bloqué par défaut en JDBC, mais jamais suffisant) |
| **Fuite par message d’erreur** | \`'\` (simple apostrophe) | Affiche une \`SQLException\` révélant le SGBD et les noms de tables |

:::exam Question classique d’examen (Rattrapage 2026 Q3, 4 pts)
Sachez : (1) définir le principe de l’injection SQL (mélange code/données par concaténation), (2) montrer **3 exemples précis** d’attaques avec la requête SQL résultante, et (3) proposer la protection adaptée (\`PreparedStatement\`, moindre privilège, validation/liste blanche, messages d’erreur génériques).
:::

:::piege Pourquoi échapper les apostrophes à la main ne suffit pas
Remplacer \`'\` par \`''\` (Astuce 1 du cours) oublie d’autres caractères (\`\\\`, encodages, champs numériques sans apostrophes comme \`WHERE id = 1 OR 1=1\`). La seule défense systématique est **\`PreparedStatement\`** (sujet suivant).
:::`,
      examples: [
        {
          id: 'ch6-sqli-demo',
          title: 'Démonstration défensive : requête détournée par concaténation',
          code: `public class Main {
    static String construireRequeteVulnerable(String login, String mdp) {
        return "SELECT * FROM utilisateur WHERE login = '" + login + "' AND mdp = '" + mdp + "'";
    }

    static String diagnostiquerFaille(String sql) {
        String lower = sql.toLowerCase();
        if (lower.contains("--")) return "CONTOURNEMENT : commentaire SQL neutralise la fin du WHERE";
        if (lower.contains("or '1'='1") || lower.contains("or true")) return "CONTOURNEMENT : tautologie rend WHERE toujours vrai";
        if (lower.contains("drop table")) return "DESTRUCTION : tentative d'injection d'ordre DROP";
        return "Requête normale";
    }

    public static void main(String[] args) {
        String[][] essais = {
            {"amine", "secret123"},
            {"admin' -- ", "nimporte"},
            {"inconnu", "' OR '1'='1"},
            {"x'; DROP TABLE utilisateur; -- ", ""}
        };

        for (String[] e : essais) {
            String sql = construireRequeteVulnerable(e[0], e[1]);
            System.out.println("SQL généré : " + sql);
            System.out.println("  -> Analyse : " + diagnostiquerFaille(sql));
        }
    }
}
`,
          expected: `SQL généré : SELECT * FROM utilisateur WHERE login = 'amine' AND mdp = 'secret123'
  -> Analyse : Requête normale
SQL généré : SELECT * FROM utilisateur WHERE login = 'admin' -- ' AND mdp = 'nimporte'
  -> Analyse : CONTOURNEMENT : commentaire SQL neutralise la fin du WHERE
SQL généré : SELECT * FROM utilisateur WHERE login = 'inconnu' AND mdp = '' OR '1'='1'
  -> Analyse : CONTOURNEMENT : tautologie rend WHERE toujours vrai
SQL généré : SELECT * FROM utilisateur WHERE login = 'x'; DROP TABLE utilisateur; -- ' AND mdp = ''
  -> Analyse : CONTOURNEMENT : commentaire SQL neutralise la fin du WHERE
`,
          note: 'On observe directement comment la concaténation `+` laisse l’attaquant injecter `--` ou `OR \'1\'=\'1` dans la grammaire SQL. Étudié dans un but strictement défensif pour justifier `PreparedStatement`.'
        }
      ]
    },
    {
      id: 'ch6-preparedstatement-defense',
      title: 'Défense contre l’injection SQL : PreparedStatement et liste blanche',
      content: `## L'essentiel

- **Solution de référence absolue** : utiliser **\`PreparedStatement\`** avec des paramètres **\`?\`** pour **toute** donnée provenant d’un utilisateur, d’un formulaire Swing ou d’un fichier.
- **Pourquoi ça protège ?** Le SGBD compile d’abord la structure SQL avec ses marqueurs \`?\`, puis reçoit les valeurs **séparément comme des données pures** : une chaîne \`admin' -- \` est cherchée littéralement comme nom de login et ne peut jamais modifier la syntaxe SQL.
- **Limite importante** : un marqueur \`?\` ne peut remplacer qu’une **valeur**, jamais un **nom de table**, un **nom de colonne** ou \`ASC/DESC\`. Pour choisir dynamiquement une table ou une colonne de tri, utilisez une **liste blanche (*whitelist*)** (comme le \`switch\` sur le profil dans \`Authentification.java\` du TD 4).
- **Défense en profondeur** : combiner \`PreparedStatement\` + liste blanche + validation Java (format, longueur) + compte MySQL au moindre privilège.

## Code sécurisé avec PreparedStatement et liste blanche (TD 4)

\`\`\`java
// 1. Liste blanche pour le nom de table (jamais concaténé depuis une saisie libre !)
String table, idCol;
switch (choixProfil) {
    case "1" -> { table = "ETUDIANT";       idCol = "idEtudiant"; }
    case "2" -> { table = "PROFESSEUR";     idCol = "idProfesseur"; }
    case "3" -> { table = "ADMINISTRATEUR"; idCol = "idAdministrateur"; }
    default  -> throw new IllegalArgumentException("Profil invalide");
}

// 2. PreparedStatement pour les données utilisateur
String sql = "SELECT " + idCol + ", Login, PassWord FROM " + table + " WHERE Login = ?";
try (Connection cn = Connexion.getConnexion();
     PreparedStatement ps = cn.prepareStatement(sql)) {
    ps.setString(1, login);          // traité STRICTEMENT comme une donnée texte
    try (ResultSet rs = ps.executeQuery()) {
        // vérification du hash BCrypt ensuite côté Java
    }
}
\`\`\`

## Tableau comparatif des défenses

| Mesure | Protège contre | Remarque |
|---|---|---|
| **\`PreparedStatement\` (\`?\`)** | Toutes injections dans les **valeurs** (\`WHERE\`, \`INSERT\`, \`UPDATE\`) | Obligatoire partout, sans exception |
| **Liste blanche (*whitelist*)** | Injections dans les **identifiants SQL** (table, colonne \`ORDER BY\`) | \`switch\` ou \`Set.of(...)\` fixe |
| **Validation d’entrées** | Données mal formées (email, note, longueur) | En complément, ne remplace jamais \`PreparedStatement\` |
| **Moindre privilège MySQL** | Escalade (\`DROP\`, lecture d’autres bases) | Limite les dégâts si une faille existe |

:::exam Règle d’or d’examen
Même si une entrée est « validée » en Java, ne la concaténez **jamais** dans un \`Statement\`. Et pour \`ORDER BY\` ou un choix de table dynamique, expliquez que \`?\` ne fonctionne pas sur les identifiants SQL et qu’il faut une **liste blanche**.
:::

:::piege Faux PreparedStatement
Écrire \`cn.prepareStatement("SELECT * FROM User WHERE Login = '" + login + "'")\` **annule toute protection** ! Le \`PreparedStatement\` n’est sûr que si toutes les valeurs utilisateur passent par \`?\` et \`ps.setXxx(...)\`.
:::

:::source Support officiel · CH6 Transactions & Sécurité (Diapos 12 & 30)
- assets/java/cours/ch6-p12-prepared.webp | Diapo 12 : Interface PreparedStatement et requêtes paramétrées
- assets/java/cours/ch6-p30-sql-injection.webp | Diapo 30 : Injection SQL : attaques et défense
:::`,
      examples: [
        {
          id: 'ch6-defense-demo',
          title: 'Simulation : même attaque bloquée par PreparedStatement + liste blanche',
          code: `import java.util.Map;
import java.util.Set;

public class Main {
    private static final Set<String> COLONNES_TRI_AUTORISEES = Set.of("nom", "apogee", "cne");

    static String resoudreTable(String profil) {
        return switch (profil) {
            case "1" -> "ETUDIANT";
            case "2" -> "PROFESSEUR";
            case "3" -> "ADMINISTRATEUR";
            default  -> throw new IllegalArgumentException("Profil refusé par liste blanche : " + profil);
        };
    }

    static boolean authentifierSecurise(Map<String, String> tableUsers, String loginSaisi, String mdpSaisi) {
        // Équivalent d'un PreparedStatement WHERE Login = ? : comparaison littérale pure
        String mdpAttendu = tableUsers.get(loginSaisi);
        return mdpAttendu != null && mdpAttendu.equals(mdpSaisi);
    }

    public static void main(String[] args) {
        Map<String, String> users = Map.of("admin", "hash_fort_admin", "scolarite", "hash_scol");

        System.out.println("Table profil 3 : " + resoudreTable("3"));
        try {
            resoudreTable("ETUDIANT; DROP TABLE NOTE");
        } catch (IllegalArgumentException e) {
            System.out.println("Liste blanche -> " + e.getMessage());
        }

        String colTri = "nom; DROP TABLE ETUDIANT";
        String triEffectif = COLONNES_TRI_AUTORISEES.contains(colTri) ? colTri : "nom";
        System.out.println("Colonne ORDER BY sécurisée : " + triEffectif);

        System.out.println("Attaque 1 (admin' -- ) : " + authentifierSecurise(users, "admin' -- ", "x"));
        System.out.println("Attaque 2 (' OR '1'='1) : " + authentifierSecurise(users, "' OR '1'='1", "x"));
        System.out.println("Connexion légitime     : " + authentifierSecurise(users, "admin", "hash_fort_admin"));
    }
}
`,
          expected: `Table profil 3 : ADMINISTRATEUR
Liste blanche -> Profil refusé par liste blanche : ETUDIANT; DROP TABLE NOTE
Colonne ORDER BY sécurisée : nom
Attaque 1 (admin' -- ) : false
Attaque 2 (' OR '1'='1) : false
Connexion légitime     : true
`,
          note: 'Avec `PreparedStatement`, les payloads `admin\' -- ` et `\' OR \'1\'=\'1` sont traités comme de simples chaînes inexistantes dans la table ; la liste blanche bloque les injections sur le nom de table ou la colonne `ORDER BY`.'
        }
      ]
    },
    {
      id: 'ch6-auth-bcrypt-audit',
      title: 'Authentification sécurisée, hachage BCrypt et audit du code JDBC',
      content: `## L'essentiel

- **Ne jamais stocker un mot de passe en clair**, ni haché avec **MD5** ou **SHA-1** seuls (cassables très vite par tables arc-en-ciel et GPU).
- **BCrypt** (bibliothèque \`jBCrypt\` utilisée dans le TD 4 Partie 2) applique un **hachage lent et salé** : un **sel aléatoire (*salt*)** unique est généré pour chaque mot de passe et inclus dans le hash final de 60 caractères (\`$2a$10$...\`).
- **Flux d’authentification sécurisé (TD 4 Q6–Q7)** :
  1. Récupérer le hash par \`SELECT id, PassWord FROM ... WHERE Login = ?\` (\`PreparedStatement\`).
  2. Vérifier avec \`BCrypt.checkpw(motDePasseSaisi, hashStocke)\`.
  3. Afficher un **message générique** (« Login ou mot de passe incorrect ») en cas d’échec (ne pas dire si le login existe).
  4. En cas de succès, mettre à jour \`ConnectionNbr = ConnectionNbr + 1, DerniereConnexion = NOW()\`.
- **Audit de code JDBC généré par IA (slide CH6)** : vérifier 6 points avant intégration (PreparedStatement partout, try-with-resources, zéro identifiant en dur, gestion d’erreurs propre, transactions cohérentes, tests hostiles).

## Hachage BCrypt en Java (TD 4 Partie 2)

\`\`\`java
import org.mindrot.jbcrypt.BCrypt;

// Lors de la création de compte : générer un sel aléatoire et hacher
String hash = BCrypt.hashpw(motDePasseClair, BCrypt.gensalt(10));
// Stocker UNIQUEMENT 'hash' dans la colonne PassWord VARCHAR(60)

// Lors de la connexion : comparer le mot de passe saisi au hash lu en base
if (hash != null && BCrypt.checkpw(motDePasseSaisi, hash)) {
    // Authentification réussie -> mise à jour DerniereConnexion
} else {
    System.out.println("Login ou Password incorrect."); // message générique !
}
\`\`\`

## Grille d’audit sécurité d’un code JDBC (notamment généré par IA)

| Point de contrôle | Ce qu’il faut chercher | Correction obligatoire |
|---|---|---|
| **1. Requêtes paramétrées** | Concaténation \`+\` avec variable dans SQL | Remplacer par \`PreparedStatement\` et \`?\` |
| **2. Fermeture ressources** | \`Connection\` / \`Statement\` / \`ResultSet\` non fermés | Envelopper dans \`try-with-resources\` |
| **3. Secrets** | Mot de passe en dur ou compte \`root\` dans le code | Externaliser (fichier config / env) + compte limité |
| **4. Gestion d’erreurs** | \`catch\` vide ou fuite de \`SQLException\` brute à l’écran | Message générique à l’utilisateur, détail dans un log |
| **5. Transactions** | Plusieurs \`DELETE\`/\`INSERT\` sans \`rollback()\` | Même \`Connection\`, \`setAutoCommit(false)\`, \`commit/rollback\` |
| **6. Tests hostiles** | Jamais testé avec \`'\`, \`' OR '1'='1\`, champ vide | Tester systématiquement les entrées malveillantes |

:::exam Pourquoi deux utilisateurs avec le même mot de passe ont-ils deux hashs BCrypt différents ?
Parce que \`BCrypt.gensalt()\` génère un **sel aléatoire unique** à chaque hachage : ainsi, deux comptes partageant le même mot de passe produisent des empreintes totalement différentes en base, empêchant les attaques par dictionnaire précalculé.
:::

:::piege Erreur de comparaison SQL sur BCrypt
On ne peut **pas** faire \`WHERE Login=? AND PassWord=?\` avec BCrypt ! Comme chaque hash possède son propre sel aléatoire, on lit d’abord la ligne par \`WHERE Login=?\`, puis on appelle \`BCrypt.checkpw(saisi, hashEnBase)\` côté Java.
:::`,
      examples: [
        {
          id: 'ch6-bcrypt-demo',
          title: 'Simulation de hachage salé (concept BCrypt) avec SHA-256 + sel déterministe',
          code: `import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

public class Main {
    static String hacherAvecSel(String motDePasse, String sel) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] bytes = md.digest((sel + ":" + motDePasse).getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (int i = 0; i < 8; i++) hex.append(String.format("%02x", bytes[i]));
            return "$salted$" + sel + "$" + hex;
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static boolean verifier(String motDePasseSaisi, String hashStocke) {
        String[] parts = hashStocke.split("\\\\$"); // ["", "salted", sel, empreinte]
        if (parts.length != 4) return false;
        String sel = parts[2];
        return hashStocke.equals(hacherAvecSel(motDePasseSaisi, sel));
    }

    public static void main(String[] args) {
        // Deux utilisateurs choisissent le MÊME mot de passe mais reçoivent deux sels différents
        String hashAmine = hacherAvecSel("Java2026!", "saltA91");
        String hashSara  = hacherAvecSel("Java2026!", "saltZ47");

        System.out.println("Hash Amine : " + hashAmine);
        System.out.println("Hash Sara  : " + hashSara);
        System.out.println("Hashs différents malgré même mdp : " + !hashAmine.equals(hashSara));
        System.out.println("Vérification bon mdp (Amine)     : " + verifier("Java2026!", hashAmine));
        System.out.println("Vérification mauvais mdp (Amine) : " + verifier("wrong", hashAmine));
    }
}
`,
          expected: `Hash Amine : $salted$saltA91$ccc79bb19a7ed549
Hash Sara  : $salted$saltZ47$032403dcf29c82d7
Hashs différents malgré même mdp : true
Vérification bon mdp (Amine)     : true
Vérification mauvais mdp (Amine) : false
`,
          note: 'Cette démonstration JDK pure illustre le mécanisme clé de BCrypt : le sel est stocké dans la chaîne de hash (`$algo$sel$empreinte`), garantissant deux empreintes distinctes pour un même mot de passe (en production, utilisez BCrypt ou Argon2).'
        }
      ]
    },
    {
      id: 'ch6-td-examen',
      title: 'TD 4 (Parties 1 & 2) et Examen de Rattrapage 2026 : transactions et contrôle d’accès',
      content: `## L'essentiel

:::enonce Série N° 4 (TD 4), Transactions JDBC, Authentification & Sécurité
Compléter l'application *Gestion Universitaire* (\`DBFSTetouan\`) avec la gestion des filières, modules, étudiants, évaluations, les suppressions transactionnelles et l'authentification sécurisée.

### Q1. Gestion des filières et des modules
Développer \`GestionFiliere\` et \`GestionModule\` (CRUD : Ajouter, Modifier, Supprimer, Rechercher, Afficher) en respectant les associations entre filières et modules.

### Q2. Gestion des étudiants
Compléter \`GestionEtudiant\` (CRUD), permettre d'inscrire un étudiant dans une filière existante et d'afficher les étudiants inscrits dans une filière donnée.

### Q3. Gestion des évaluations
Développer \`GestionNote\` (ajouter, modifier, rechercher, afficher) : chaque note est associée à un étudiant, un module, une session (\`Normale\` ou \`Rattrapage\`) et une année universitaire par défaut \`2026/2027\`. Vérifier que la note est comprise entre \`0\` et \`20\`.

### Q4. Suppression avec transactions JDBC
Implémenter avec \`setAutoCommit(false)\`, \`commit()\` et \`rollback()\` :
- Suppression d'un étudiant et de toutes ses évaluations associées.
- Suppression d'une filière, de ses modules et évaluations (sans supprimer les étudiants inscrits, qui doivent être réaffectés préalablement).

### Q5–Q6. Comptes utilisateurs et authentification
Créer la table \`COMPTE_UTILISATEUR\` (\`login\`, mot de passe haché, dernière date de connexion, référence administrateur). Développer \`GestionAuthentification\` pour vérifier les identifiants et mettre à jour la dernière date de connexion.

### Q7–Q8. Protection contre les injections SQL & intégration
Sécuriser obligatoirement les requêtes d'authentification avec \`PreparedStatement\` et hacher les mots de passe avec \`BCrypt\`. Intégrer l'authentification dans \`Main\` et tester les tentatives non autorisées et d'injection SQL.
:::

:::enonce Examen Rattrapage 2026 : Sécurité & Transactions (Q2–Q5)
Extrait sécurité/transactions du contrôle de rattrapage 2026 (sujet complet dans le Chapitre 8).

### Question 2 : Enregistrement DB + Excel (4 pts)
\`saveuser()\` insère l'utilisateur dans \`User\` (\`PreparedStatement\` + mot de passe haché) et l'ajoute dans \`User.xls\`.

### Question 3 : SQL Injection (4 pts)
Expliquer le principe d'une attaque SQL Injection, donner **3 exemples d'attaques** et **3 méthodes de protection**.

### Question 4 : Authentification & Journalisation (4 pts)
Vérifier \`Login\` / \`Passwd\` puis enregistrer de façon atomique \`DateConnect\` et \`HeureConnect\` dans la table \`Connect\`.

### Question 5 : Suppression transactionnelle (4 pts)
Supprimer d'abord les entrées dans \`Connect\`, puis l'utilisateur dans \`User\` par \`IDUser\`, après confirmation.
:::

## Corrigé type : Authentification + Journalisation Connect (Rattrapage 2026 Q4)

\`\`\`java
public boolean authentifierEtJournaliser(String login, String mdpSaisi) throws SQLException {
    String sqlAuth = "SELECT IDUser, Passwd FROM User WHERE Login = ?";
    String sqlLog  = "INSERT INTO Connect(IDUser, DateConnect, HeureConnect) VALUES(?, CURDATE(), CURTIME())";

    try (Connection cn = ConnexionBD.getConnection()) {
        cn.setAutoCommit(false);
        try (PreparedStatement psAuth = cn.prepareStatement(sqlAuth)) {
            psAuth.setString(1, login.trim());
            try (ResultSet rs = psAuth.executeQuery()) {
                if (!rs.next() || !BCrypt.checkpw(mdpSaisi, rs.getString("Passwd"))) {
                    cn.rollback();
                    return false;
                }
                int idUser = rs.getInt("IDUser");
                try (PreparedStatement psLog = cn.prepareStatement(sqlLog)) {
                    psLog.setInt(1, idUser);
                    psLog.executeUpdate();
                }
                cn.commit();
                return true;
            }
        } catch (SQLException e) {
            cn.rollback();
            throw e;
        } finally {
            cn.setAutoCommit(true);
        }
    }
}
\`\`\`

## Synthèse barème Q3 : Les 3 attaques et leurs protections

1. **Contournement par commentaire** (\`admin' -- \`) → **\`PreparedStatement\`** avec paramètre \`?\`.
2. **Tautologie logique** (\`' OR '1'='1\`) → **\`PreparedStatement\`** + vérification du mot de passe haché (**BCrypt**) côté Java.
3. **Destruction / escalade** (\`'; DROP TABLE User; -- \`) → **\`PreparedStatement\`** + **moindre privilège MySQL** (compte sans droit \`DROP\`) + **messages d’erreur génériques**.

:::exam Réflexe gagnant pour Q5 (Suppression d’un utilisateur)
Comme \`Connect.IDUser\` référence \`User(IDUser)\`, supprimer directement dans \`User\` échoue si l’utilisateur s’est déjà connecté (violation FK 1451) ! Dans une transaction (\`setAutoCommit(false)\`), exécutez d’abord \`DELETE FROM Connect WHERE IDUser=?\`, puis \`DELETE FROM User WHERE IDUser=?\`, puis \`commit()\`.
:::

:::source Énoncés officiels · TD 4 Java & Examen Rattrapage 2026
- assets/java/tds/td4-java.webp | Feuille officielle du TD N°4 Java (Transactions & Sécurité)
- assets/java/tds/exam-ratt-2026-p1.webp | Examen Rattrapage Java 2026
:::`,
      examples: [
        {
          id: 'ch6-td-examen-demo',
          title: 'Simulation Examen Rattrapage 2026 : User, Connect, anti-SQLi et suppression transactionnelle',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    record User(int id, String nom, String login, String hash) {}
    record ConnexionLog(int idConnect, int idUser, String date, String heure) {}

    static class MiniAuthSystem {
        private final Map<Integer, User> users = new LinkedHashMap<>();
        private final List<ConnexionLog> logs = new ArrayList<>();
        private int seqUser = 1;
        private int seqLog = 1;

        private static String simHash(String pwd) { return "BCrypt$" + Integer.toHexString(("salt:" + pwd).hashCode()); }

        int saveUser(String nom, String login, String pwdClair) {
            int id = seqUser++;
            users.put(id, new User(id, nom, login, simHash(pwdClair)));
            return id;
        }

        boolean loginSecurise(String login, String pwdSaisi, String date, String heure) {
            // PreparedStatement : recherche exacte du login, jamais d'interprétation SQL
            User trouve = users.values().stream().filter(u -> u.login().equals(login)).findFirst().orElse(null);
            if (trouve == null || !trouve.hash().equals(simHash(pwdSaisi))) {
                System.out.println("AUTH REFUSÉE (" + login + ") -> Login ou Password incorrect.");
                return false;
            }
            logs.add(new ConnexionLog(seqLog++, trouve.id(), date, heure));
            System.out.println("AUTH OK (" + trouve.nom() + ") -> Connect enregistré [" + date + " " + heure + "]");
            return true;
        }

        void supprimerUserTransaction(int idUser) {
            int logsAvant = logs.size();
            if (!users.containsKey(idUser)) {
                System.out.println("ROLLBACK : IDUser=" + idUser + " introuvable.");
                return;
            }
            logs.removeIf(l -> l.idUser() == idUser);
            User supprime = users.remove(idUser);
            System.out.println("COMMIT DELETE User #" + idUser + " (" + supprime.login() + ") + "
                + (logsAvant - logs.size()) + " log(s) Connect supprimé(s).");
        }
    }

    public static void main(String[] args) {
        MiniAuthSystem sys = new MiniAuthSystem();
        int idAdmin = sys.saveUser("Admin APOGEE", "admin", "Fst@2026");

        // Tentatives d'injection SQL bloquées
        sys.loginSecurise("admin' -- ", "x", "2026-12-21", "09:00:00");
        sys.loginSecurise("' OR '1'='1", "x", "2026-12-21", "09:01:00");

        // Connexion légitime -> enregistre dans Connect
        sys.loginSecurise("admin", "Fst@2026", "2026-12-21", "09:05:00");

        // Suppression transactionnelle Connect -> User (Q5)
        sys.supprimerUserTransaction(idAdmin);
    }
}
`,
          expected: `AUTH REFUSÉE (admin' -- ) -> Login ou Password incorrect.
AUTH REFUSÉE (' OR '1'='1) -> Login ou Password incorrect.
AUTH OK (Admin APOGEE) -> Connect enregistré [2026-12-21 09:05:00]
COMMIT DELETE User #1 (admin) + 1 log(s) Connect supprimé(s).
`,
          note: 'Cette simulation exécutable réunit les questions Q2 (`saveUser`), Q3/Q4 (authentification protégée contre les injections SQL + insertion dans `Connect`) et Q5 (suppression transactionnelle `Connect` puis `User`) de l’Examen de Rattrapage 2026.'
        }
      ]
    }
  ]
});
