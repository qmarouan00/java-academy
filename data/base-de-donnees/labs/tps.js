window.BDD_TPS = [
  {
    id: 'tp1',
    number: 1,
    title: 'TP 1 : Opérations SQL de base (Entreprise)',
    dataset: 'entreprise',
    runnable: true,
    summary: 'Création des tables departements et employes, insertions, filtres WHERE, tris ORDER BY, mises à jour UPDATE et suppressions DELETE.',
    tasks: [
      {
        title: '1. Sélection filtrée et triée',
        statement: 'Afficher le nom, prénom, poste et salaire des employés gagnant strictement plus de 8 000 DH, triés du salaire le plus élevé au plus bas.',
        query: 'SELECT nom, prenom, poste, salaire\nFROM employes\nWHERE salaire > 8000\nORDER BY salaire DESC;'
      },
      {
        title: '2. Jointure employés ↔ départements',
        statement: 'Afficher chaque employé avec le nom et la ville de son département (en filtrant sur les départements situés à Rabat).',
        query: "SELECT e.nom, e.prenom, e.poste, d.nom AS departement, d.ville\nFROM employes e\nJOIN departements d ON e.id_dept = d.id_dept\nWHERE d.ville = 'Rabat'\nORDER BY e.nom;"
      },
      {
        title: '3. Mise à jour conditionnelle et vérification',
        statement: 'Augmenter de 10 % le salaire des développeurs, puis afficher la nouvelle grille salariale du département Informatique.',
        query: "UPDATE employes\nSET salaire = salaire * 1.10\nWHERE poste = 'Développeur';\n\nSELECT nom, prenom, poste, ROUND(salaire, 2) AS nouveau_salaire\nFROM employes\nWHERE id_dept = 1\nORDER BY salaire DESC;"
      }
    ]
  },
  {
    id: 'tp2',
    number: 2,
    title: 'TP 2 : Agrégations, Jointures & Utilisateurs (Boutique)',
    dataset: 'boutique',
    runnable: true,
    summary: 'Requêtes d’agrégation (COUNT, SUM, AVG, GROUP BY, HAVING), jointures multi-tables sur client/commande/ligne_commande/produit et gestion des privilèges utilisateurs.',
    tasks: [
      {
        title: '1. Chiffre d’affaires par client (commandes livrées)',
        statement: 'Calculer pour chaque client ayant au moins une commande livrée son nombre de commandes et le montant total dépensé.',
        query: "SELECT c.nom, c.prenom, c.ville,\n       COUNT(DISTINCT cmd.id_commande) AS nb_cmd,\n       ROUND(SUM(lc.quantite * p.prix_unitaire), 2) AS total_dh\nFROM client c\nJOIN commande cmd ON c.id_client = cmd.id_client\nJOIN ligne_commande lc ON cmd.id_commande = lc.id_commande\nJOIN produit p ON lc.id_produit = p.id_produit\nWHERE cmd.statut = 'livree'\nGROUP BY c.id_client, c.nom, c.prenom, c.ville\nORDER BY total_dh DESC;"
      },
      {
        title: '2. Clients n’ayant jamais passé de commande (LEFT JOIN)',
        statement: 'Lister les clients inscrits qui n’apparaissent dans aucune commande.',
        query: 'SELECT c.id_client, c.nom, c.prenom, c.ville\nFROM client c\nLEFT JOIN commande cmd ON c.id_client = cmd.id_client\nWHERE cmd.id_commande IS NULL;'
      },
      {
        title: '3. Catégories dont le prix moyen dépasse 1 000 DH (HAVING)',
        statement: 'Afficher les catégories de produits avec le nombre de références et le prix moyen, uniquement lorsque le prix moyen > 1 000 DH.',
        query: 'SELECT categorie, COUNT(*) AS nb_produits, ROUND(AVG(prix_unitaire), 2) AS prix_moyen\nFROM produit\nGROUP BY categorie\nHAVING AVG(prix_unitaire) > 1000\nORDER BY prix_moyen DESC;'
      }
    ]
  },
  {
    id: 'tp3',
    number: 3,
    title: 'TP 3 : Fonctions, Procédures Stockées & Transactions (Banque)',
    dataset: 'entreprise',
    runnable: false,
    summary: 'Écriture de fonctions scalaires, procédures avec paramètres OUT/INOUT et virement bancaire sécurisé par transaction ACID (START TRANSACTION / COMMIT / ROLLBACK).',
    tasks: [
      {
        title: 'Procédure de virement bancaire transactionnel (MySQL)',
        statement: 'Écrire une procédure `virer(p_src, p_dst, p_montant)` qui vérifie le solde du compte source, débite `p_src`, crédite `p_dst` et annule toute l’opération (`ROLLBACK`) si le solde est insuffisant.',
        query: `DELIMITER $$
CREATE PROCEDURE virer(
  IN p_src INT,
  IN p_dst INT,
  IN p_montant DECIMAL(10,2)
)
BEGIN
  DECLARE v_solde DECIMAL(10,2);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;
  SELECT solde INTO v_solde FROM compte WHERE id_compte = p_src FOR UPDATE;
  IF v_solde < p_montant THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Solde insuffisant';
  ELSE
    UPDATE compte SET solde = solde - p_montant WHERE id_compte = p_src;
    UPDATE compte SET solde = solde + p_montant WHERE id_compte = p_dst;
    COMMIT;
  END IF;
END$$
DELIMITER ;`
      }
    ]
  },
  {
    id: 'tp4',
    number: 4,
    title: 'TP 4 : Curseurs & Gestion des Exceptions',
    dataset: 'entreprise',
    runnable: false,
    summary: 'Parcours ligne par ligne avec DECLARE/OPEN/FETCH/CLOSE, curseurs imbriqués et gestion des handlers CONTINUE/EXIT pour NOT FOUND et SQLEXCEPTION.',
    tasks: [
      {
        title: 'Parcours par curseur avec handler NOT FOUND (MySQL)',
        statement: 'Parcourir les employés pour calculer une prime progressive selon le salaire en utilisant un curseur et un `CONTINUE HANDLER FOR NOT FOUND`.',
        query: `DELIMITER $$
CREATE PROCEDURE calculer_primes()
BEGIN
  DECLARE v_done INT DEFAULT 0;
  DECLARE v_id   INT;
  DECLARE v_sal  DECIMAL(10,2);
  DECLARE v_taux DECIMAL(4,2);

  DECLARE cur CURSOR FOR SELECT id_emp, salaire FROM employes;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;

  OPEN cur;
  lecture: LOOP
    FETCH cur INTO v_id, v_sal;
    IF v_done = 1 THEN LEAVE lecture; END IF;
    SET v_taux = IF(v_sal >= 10000, 0.05, 0.10);
    INSERT INTO primes(id_emp, montant) VALUES (v_id, v_sal * v_taux);
  END LOOP;
  CLOSE cur;
END$$
DELIMITER ;`
      }
    ]
  },
  {
    id: 'tp5',
    number: 5,
    title: 'TP 5 : Déclencheurs (Triggers) & SQL Dynamique',
    dataset: 'boutique',
    runnable: false,
    summary: 'Journalisation automatique avec triggers AFTER INSERT/UPDATE/DELETE (OLD/NEW) et exécution de requêtes paramétrées avec PREPARE / EXECUTE / DEALLOCATE.',
    tasks: [
      {
        title: '1. Trigger d’audit AFTER INSERT sur produit (MySQL)',
        statement: 'Créer `trg_produit_ai` qui enregistre chaque nouveau produit dans `audit_produit` avec `NEW.id_produit` et `CURRENT_USER()`.',
        query: `DELIMITER $$
CREATE TRIGGER trg_produit_ai
AFTER INSERT ON produit
FOR EACH ROW
BEGIN
  INSERT INTO audit_produit (action, id_produit, details, utilisateur)
  VALUES (
    'INSERT',
    NEW.id_produit,
    CONCAT('Nouveau produit : ', NEW.libelle, ' - prix ', NEW.prix),
    CURRENT_USER()
  );
END$$
DELIMITER ;`
      },
      {
        title: '2. Requête préparée dynamique (PREPARE / EXECUTE)',
        statement: 'Compiler une seule fois une requête filtrant les produits par prix minimum et stock minimum, puis l’exécuter avec deux jeux de paramètres.',
        query: `SET @sql = 'SELECT id_produit, libelle, prix, stock FROM produit WHERE prix > ? AND stock >= ?';
PREPARE stmt FROM @sql;

SET @prix_min = 200, @stock_min = 10;
EXECUTE stmt USING @prix_min, @stock_min;

SET @prix_min = 100;
EXECUTE stmt USING @prix_min, @stock_min;

DEALLOCATE PREPARE stmt;`
      }
    ]
  },
  {
    id: 'tp6',
    number: 6,
    title: 'TP 6 : Événements Programmés, Index & Optimisation',
    dataset: 'boutique',
    runnable: true,
    summary: 'Planification de tâches de maintenance (CREATE EVENT) et mesure de l’impact des index B-Tree avec EXPLAIN sur de grands volumes.',
    tasks: [
      {
        title: '1. Créer un index et comparer le plan d’exécution (EXPLAIN)',
        statement: 'Créer un index sur `commande(statut, id_client)` puis inspecter le plan d’exécution d’une requête filtrée sur le statut.',
        query: "CREATE INDEX idx_cmd_statut_client ON commande(statut, id_client);\n\nEXPLAIN QUERY PLAN\nSELECT id_commande, id_client, date_commande\nFROM commande\nWHERE statut = 'livree';"
      },
      {
        title: '2. Événement programmé d’archivage mensuel (MySQL)',
        statement: 'Automatiser chaque mois la purge des commandes annulées de plus d’un an avec `CREATE EVENT`.',
        query: `SET GLOBAL event_scheduler = ON;

CREATE EVENT evt_purge_annulees
ON SCHEDULE EVERY 1 MONTH
DO
  DELETE FROM commande
  WHERE statut = 'annulee'
    AND date_commande < DATE_SUB(CURDATE(), INTERVAL 1 YEAR);`,
        runnable: false
      }
    ]
  },
  {
    id: 'tp7',
    number: 7,
    title: 'TP 7 : MongoDB : Initiation aux Requêtes CRUD (mongosh)',
    dataset: 'entreprise',
    runnable: false,
    summary: 'Découverte de mongosh sur la base ecole (collection etudiants) : insertOne/insertMany, find avec opérateurs ($gt, $in, $and/$or), projections, sort/limit, updateOne et deleteOne.',
    tasks: [
      {
        title: '1. Insertion et recherche filtrée dans ecole.etudiants',
        statement: 'Sélectionner la base `ecole`, insérer l’étudiante Sara Alaoui (20 ans, Informatique, note 15.5, Tétouan, matières BD & Web), puis afficher les étudiants d’Informatique ayant une note >= 14 triés par note décroissante.',
        query: `use ecole;

db.etudiants.insertOne({
  nom: "Alaoui",
  prenom: "Sara",
  age: 20,
  filiere: "Informatique",
  note: 15.5,
  ville: "Tétouan",
  matieres: ["BD", "Web"]
});

db.etudiants.find(
  { filiere: "Informatique", note: { $gte: 14 } },
  { _id: 0, nom: 1, prenom: 1, note: 1 }
).sort({ note: -1 });`
      },
      {
        title: '2. Mise à jour et suppression ciblée',
        statement: 'Ajouter `"MongoDB"` au tableau `matieres` de Sara Alaoui et supprimer les étudiants dont la note est strictement inférieure à 8.',
        query: `db.etudiants.updateOne(
  { nom: "Alaoui", prenom: "Sara" },
  { $addToSet: { matieres: "MongoDB" } }
);

db.etudiants.deleteMany({ note: { $lt: 8 } });`
      }
    ]
  }
];
