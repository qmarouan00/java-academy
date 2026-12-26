window.BDD_CHAPTERS = window.BDD_CHAPTERS || [];
window.BDD_CHAPTERS.push({
  id: 'ch5',
  number: 5,
  title: 'Programmation Avancée & Optimisation',
  duration: '5 h 00',
  tag: 'Curseurs · Triggers · Index · ACID',
  description: 'Maîtriser les procédures et fonctions stockées, les curseurs et handlers d’exceptions, les déclencheurs (triggers), le SQL dynamique, les événements programmés, les transactions ACID et l’optimisation par index.',
  topics: [
    {
      id: 'ch5-routines',
      title: 'Procédures et Fonctions stockées (IN, OUT, INOUT)',
      content: `## L'essentiel

- Les **sous-programmes stockés** sont compilés et mémorisés dans le dictionnaire de données du SGBD : ils réduisent le trafic réseau, centralisent la logique métier et renforcent la sécurité.
- **Procédure stockée (\`CREATE PROCEDURE\`)** : appelée avec \`CALL nom(...)\` ; accepte des paramètres \`IN\` (entrée, par défaut), \`OUT\` (sortie) et \`INOUT\` (entrée/sortie) ; peut retourner plusieurs jeux de résultats et exécuter des transactions.
- **Fonction stockée (\`CREATE FUNCTION\`)** : appelée directement dans une expression SQL (\`SELECT fn(col)...\`) ; paramètres uniquement \`IN\` ; retourne **une unique valeur** via \`RETURNS type\` + \`RETURN val;\`.

| Critère | Procédure stockée | Fonction stockée |
|---|---|---|
| Appel | \`CALL ma_proc(a, @b);\` | Utilisable dans \`SELECT\`, \`WHERE\`, \`ORDER BY\` |
| Paramètres | \`IN\`, \`OUT\`, \`INOUT\` | \`IN\` uniquement |
| Valeur de retour | 0, 1 ou plusieurs via \`OUT\` / \`SELECT\` | Obligatoirement **1 valeur scalaire** (\`RETURN\`) |
| Transactions (\`COMMIT\`) | Autorisées | Interdites |`,
      dataset: 'entreprise'
    },
    {
      id: 'ch5-curseurs-handlers',
      title: 'Curseurs et Gestion des Exceptions (Handlers)',
      content: `## L'essentiel

- Un **curseur** permet de parcourir un jeu de résultats **ligne par ligne** dans un bloc procédural.
- **Cycle de vie strict en 4 étapes** : \`DECLARE\` → \`OPEN\` → \`FETCH\` (en boucle) → \`CLOSE\`.
- **Handlers d’exceptions** :
  - \`DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fin = 1;\` : intercepte la fin du curseur sans quitter le bloc.
  - \`DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; ... END;\` : annule proprement et quitte le bloc en cas d’erreur SQL.
  - \`SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '...';\` : lève une exception métier personnalisée.

## Cycle de vie d'un curseur MySQL

:::diagram
type: state
title: Cycle de vie d'un curseur SQL
state decl "DECLARE" [slate]
  initial: true
  sub: Associe la requête SELECT
state open "OPEN" [accent]
  sub: Exécute & positionne avant ligne 1
state fetch "FETCH" [teal]
  sub: Lit la ligne courante dans variables
state close "CLOSE" [green]
  final: true
  sub: Libère la mémoire

decl -> open : Ouverture
open -> fetch : 1ère lecture
fetch -> fetch : Ligne suivante
fetch -> close : NOT FOUND (handler)
:::

\`\`\`sql
DELIMITER $$
CREATE PROCEDURE rapport_salaires()
BEGIN
  DECLARE v_fin INT DEFAULT 0;
  DECLARE v_nom VARCHAR(50);
  DECLARE v_sal DECIMAL(10,2);

  DECLARE cur_emp CURSOR FOR SELECT nom, salaire FROM employes;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fin = 1;

  OPEN cur_emp;
  boucle: LOOP
    FETCH cur_emp INTO v_nom, v_sal;
    IF v_fin = 1 THEN LEAVE boucle; END IF;
    -- Traitement ligne par ligne ici
  END LOOP;
  CLOSE cur_emp;
END$$
DELIMITER ;
\`\`\``,
      dataset: 'entreprise'
    },
    {
      id: 'ch5-triggers-dyn',
      title: 'Déclencheurs (Triggers), SQL Dynamique et Événements programmés',
      content: `## L'essentiel

- Un **Déclencheur (Trigger)** s’exécute **automatiquement** avant (\`BEFORE\`) ou après (\`AFTER\`) un \`INSERT\`, \`UPDATE\` ou \`DELETE\` sur une table (\`FOR EACH ROW\`).
- **Pseudo-enregistrements \`OLD\` et \`NEW\`** :
  - \`INSERT\` : seul **\`NEW\`** existe (pas d’\`OLD\`).
  - \`DELETE\` : seul **\`OLD\`** existe (pas de \`NEW\`).
  - \`UPDATE\` : **\`OLD\`** (avant) et **\`NEW\`** (après) existent tous les deux.
- **SQL Dynamique** : construit et compile une requête paramétrée à l’exécution via \`PREPARE stmt FROM @sql; EXECUTE stmt USING @p1; DEALLOCATE PREPARE stmt;\` (protège contre l’injection SQL et évite de recompiler).
- **Événements programmés (\`CREATE EVENT\`)** : tâches planifiées côté serveur (ex. archivage nocturne \`EVERY 1 DAY\`), actives quand \`event_scheduler = ON\`.

\`\`\`sql
DELIMITER $$
CREATE TRIGGER trg_produit_ai
AFTER INSERT ON produit
FOR EACH ROW
BEGIN
  INSERT INTO audit_produit (action, id_produit, details, utilisateur)
  VALUES ('INSERT', NEW.id_produit,
          CONCAT('Nouveau produit : ', NEW.designation, ' - ', NEW.prix_unitaire),
          CURRENT_USER());
END$$
DELIMITER ;
\`\`\`

:::exam À retenir pour l’examen
On utilise **\`BEFORE INSERT\`** pour valider ou modifier \`NEW.colonne\` avant l’écriture, et **\`AFTER INSERT\`** pour auditer ou journaliser (car un identifiant \`AUTO_INCREMENT\` n’est garanti connu qu’après l’insertion).
:::`,
      dataset: 'boutique'
    },
    {
      id: 'ch5-transactions-index',
      title: 'Transactions ACID, Index B-Tree et Optimisation (EXPLAIN)',
      content: `## L'essentiel

- Une **transaction** regroupe plusieurs opérations en une unité indivisible (\`START TRANSACTION\`, \`COMMIT\`, \`ROLLBACK\`, \`SAVEPOINT\`) respectant les propriétés **ACID** :
  - **Atomicité** : tout réussit ou tout est annulé (\`ROLLBACK\`).
  - **Cohérence** : la base passe d’un état valide à un autre état valide (contraintes respectées).
  - **Isolation** : les transactions concurrentes ne s’interfèrent pas.
  - **Durabilité** : une fois \`COMMIT\` validé, les données résistent à une panne.
- **Index (B-Tree)** : structure de données triée (arbre équilibré) associée à une ou plusieurs colonnes permettant d’accélérer drastiquement les recherches (\`WHERE\`, \`JOIN\`, \`ORDER BY\`) en passant d’un **Full Table Scan O(n)** à une recherche **O(log n)**.
- **Compromis d’un index** : accélère les \`SELECT\`, mais **ralentit légèrement les \`INSERT/UPDATE/DELETE\`** (mise à jour de l’arbre) et occupe de l’espace disque.
- **\`EXPLAIN\`** (ou \`EXPLAIN QUERY PLAN\` sous SQLite) affiche le plan d’exécution choisi par l’optimiseur.

## Structure d'un index B-Tree

:::diagram
type: tree
title: Recherche rapide via Index B-Tree
root "Racine [100 | 500]" [accent]
  child "Nœud [1..99]" [teal]
    child "Feuille id=42 → Ligne" [green]
  child "Nœud [100..499]" [teal]
    child "Feuille id=250 → Ligne" [green]
  child "Nœud [500..999]" [teal]
    child "Feuille id=812 → Ligne" [green]
:::

:::piege Piège classique
Sous MySQL, les commandes LDD (\`CREATE\`, \`ALTER\`, \`DROP\`, \`TRUNCATE\`) déclenchent un **\`COMMIT\` implicite** : impossible de les annuler avec \`ROLLBACK\`.
:::`,
      dataset: 'boutique',
      sampleQuery: 'EXPLAIN QUERY PLAN\nSELECT c.nom, cmd.date_commande, cmd.statut\nFROM client c\nJOIN commande cmd ON c.id_client = cmd.id_client\nWHERE c.ville = \'Tanger\';'
    }
  ]
});
