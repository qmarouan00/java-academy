/* ==========================================================================
   Bases de Données Avancées : Jeux de données SQLite exécutables + schémas
   ========================================================================== */
window.BDD_DATASETS = {
  entreprise: {
    id: 'entreprise',
    name: 'entreprise (TP 1)',
    description: 'Départements et employés d’une entreprise marocaine (5 départements, 10 employés).',
    defaultQuery: 'SELECT e.nom, e.prenom, e.poste, e.salaire, d.nom AS departement, d.ville\nFROM employes e\nJOIN departements d ON e.id_dept = d.id_dept\nORDER BY e.salaire DESC;',
    tables: [
      {
        name: 'departements',
        columns: [
          { name: 'id_dept', type: 'INT', key: 'PK' },
          { name: 'nom', type: 'VARCHAR(60)', notNull: true },
          { name: 'ville', type: 'VARCHAR(60)' }
        ]
      },
      {
        name: 'employes',
        columns: [
          { name: 'id_emp', type: 'INT', key: 'PK' },
          { name: 'nom', type: 'VARCHAR(50)', notNull: true },
          { name: 'prenom', type: 'VARCHAR(50)', notNull: true },
          { name: 'poste', type: 'VARCHAR(60)' },
          { name: 'salaire', type: 'NUMERIC(10,2)' },
          { name: 'date_embauche', type: 'DATE' },
          { name: 'id_dept', type: 'INT', key: 'FK', ref: 'departements(id_dept)' }
        ]
      }
    ],
    setupSql: [
      'CREATE TABLE departements (',
      '  id_dept INTEGER PRIMARY KEY,',
      '  nom TEXT NOT NULL,',
      '  ville TEXT',
      ');',
      'CREATE TABLE employes (',
      '  id_emp INTEGER PRIMARY KEY,',
      '  nom TEXT NOT NULL,',
      '  prenom TEXT NOT NULL,',
      '  poste TEXT,',
      '  salaire REAL CHECK (salaire >= 0),',
      '  date_embauche TEXT,',
      '  id_dept INTEGER REFERENCES departements(id_dept)',
      ');',
      "INSERT INTO departements VALUES (1,'Informatique','Rabat'),(2,'Ressources Humaines','Casablanca'),(3,'Comptabilité','Rabat'),(4,'Commercial','Kénitra'),(5,'Logistique','Tanger');",
      "INSERT INTO employes VALUES (1,'Alaoui','Karim','Développeur',9000,'2019-03-15',1),(2,'Bennani','Sara','Chef de projet',14000,'2017-06-01',1),(3,'El Idrissi','Omar','Technicien',6500,'2021-09-20',1),(4,'Tazi','Leila','Responsable RH',12000,'2016-01-10',2),(5,'Fassi','Youssef','Assistant RH',5500,'2022-02-14',2),(6,'Chraibi','Nadia','Comptable',8000,'2018-11-05',3),(7,'Berrada','Hamza','Directeur financier',18000,'2015-04-22',3),(8,'Lahlou','Imane','Commerciale',7000,'2020-07-30',4),(9,'Mansouri','Rachid','Commercial',7500,'2019-10-12',4),(10,'Sefrioui','Salma','Développeur',8500,'2022-05-09',1);"
    ].join('\n')
  },
  boutique: {
    id: 'boutique',
    name: 'boutique (TP 2 & TP 6)',
    description: 'Boutique en ligne : clients, produits, commandes et lignes de commande (relation N:N).',
    defaultQuery: 'SELECT c.nom, c.ville, COUNT(DISTINCT cmd.id_commande) AS nb_commandes,\n       ROUND(SUM(lc.quantite * p.prix_unitaire), 2) AS chiffre_affaires\nFROM client c\nJOIN commande cmd ON c.id_client = cmd.id_client\nJOIN ligne_commande lc ON cmd.id_commande = lc.id_commande\nJOIN produit p ON lc.id_produit = p.id_produit\nWHERE cmd.statut = \'livree\'\nGROUP BY c.id_client, c.nom, c.ville\nORDER BY chiffre_affaires DESC;',
    tables: [
      {
        name: 'client',
        columns: [
          { name: 'id_client', type: 'INT', key: 'PK' },
          { name: 'nom', type: 'VARCHAR(50)', notNull: true },
          { name: 'prenom', type: 'VARCHAR(50)', notNull: true },
          { name: 'ville', type: 'VARCHAR(50)' },
          { name: 'date_inscription', type: 'DATE' }
        ]
      },
      {
        name: 'produit',
        columns: [
          { name: 'id_produit', type: 'INT', key: 'PK' },
          { name: 'designation', type: 'VARCHAR(100)', notNull: true },
          { name: 'categorie', type: 'VARCHAR(50)' },
          { name: 'prix_unitaire', type: 'NUMERIC(10,2)' },
          { name: 'stock', type: 'INT' }
        ]
      },
      {
        name: 'commande',
        columns: [
          { name: 'id_commande', type: 'INT', key: 'PK' },
          { name: 'id_client', type: 'INT', key: 'FK', ref: 'client(id_client)' },
          { name: 'date_commande', type: 'DATE', notNull: true },
          { name: 'statut', type: 'VARCHAR(20)' }
        ]
      },
      {
        name: 'ligne_commande',
        columns: [
          { name: 'id_commande', type: 'INT', key: 'PK/FK', ref: 'commande(id_commande)' },
          { name: 'id_produit', type: 'INT', key: 'PK/FK', ref: 'produit(id_produit)' },
          { name: 'quantite', type: 'INT', notNull: true }
        ]
      }
    ],
    setupSql: [
      'CREATE TABLE client (id_client INTEGER PRIMARY KEY, nom TEXT NOT NULL, prenom TEXT NOT NULL, ville TEXT, date_inscription TEXT);',
      'CREATE TABLE produit (id_produit INTEGER PRIMARY KEY, designation TEXT NOT NULL, categorie TEXT, prix_unitaire REAL CHECK (prix_unitaire >= 0), stock INTEGER DEFAULT 0);',
      "CREATE TABLE commande (id_commande INTEGER PRIMARY KEY, id_client INTEGER NOT NULL REFERENCES client(id_client), date_commande TEXT NOT NULL, statut TEXT CHECK (statut IN ('en_cours','livree','annulee')));",
      'CREATE TABLE ligne_commande (id_commande INTEGER REFERENCES commande(id_commande), id_produit INTEGER REFERENCES produit(id_produit), quantite INTEGER NOT NULL CHECK (quantite > 0), PRIMARY KEY (id_commande, id_produit));',
      "INSERT INTO client VALUES (1,'Benali','Amine','Tanger','2023-01-15'),(2,'El Idrissi','Sara','Casablanca','2023-03-02'),(3,'Alaoui','Youssef','Rabat','2023-06-20'),(4,'Tazi','Khadija','Tanger','2024-01-10'),(5,'Chraibi','Omar','Fès','2024-02-25'),(6,'Berrada','Lina','Casablanca','2024-05-30');",
      "INSERT INTO produit VALUES (1,'Clavier mécanique','Accessoires',450,25),(2,'Souris sans fil','Accessoires',180,40),(3,'Écran 24 pouces','Écrans',1500,12),(4,'Écran 27 pouces','Écrans',2300,8),(5,'Ordinateur portable','Ordinateurs',8900,6),(6,'Casque audio','Audio',620,18),(7,'Disque SSD 1To','Stockage',950,30);",
      "INSERT INTO commande VALUES (101,1,'2025-01-12','livree'),(102,2,'2025-01-18','livree'),(103,1,'2025-02-04','en_cours'),(104,3,'2025-02-11','livree'),(105,4,'2025-02-15','annulee'),(106,2,'2025-03-01','livree');",
      'INSERT INTO ligne_commande VALUES (101,1,2),(101,2,1),(102,5,1),(102,6,1),(103,3,2),(104,4,1),(104,7,2),(105,2,3),(106,1,1),(106,7,1);'
    ].join('\n')
  },
  caserne: {
    id: 'caserne',
    name: 'caserne (Examen 2026)',
    description: 'Base de l’exercice 3 de l’Examen Normale BDA 2026 : Officier, Bataillon, Soldat et Journal.',
    defaultQuery: 'SELECT o.nom, o.prenom, o.grade, b.id_bataillon, b.type_bataillon, b.nbr_effectif\nFROM Officier o\nJOIN Bataillon b ON o.id_officier = b.id_officier\nORDER BY b.nbr_effectif DESC;',
    tables: [
      {
        name: 'Officier',
        columns: [
          { name: 'id_officier', type: 'INT', key: 'PK' },
          { name: 'nom', type: 'VARCHAR(50)', notNull: true },
          { name: 'prenom', type: 'VARCHAR(50)', notNull: true },
          { name: 'grade', type: 'VARCHAR(50)', notNull: true },
          { name: 'date_nomination', type: 'DATE' }
        ]
      },
      {
        name: 'Bataillon',
        columns: [
          { name: 'id_bataillon', type: 'VARCHAR(10)', key: 'PK' },
          { name: 'type_bataillon', type: 'VARCHAR(50)', notNull: true },
          { name: 'nbr_effectif', type: 'INT', notNull: true },
          { name: 'id_officier', type: 'INT', key: 'FK', ref: 'Officier(id_officier)' }
        ]
      },
      {
        name: 'Soldat',
        columns: [
          { name: 'id_soldat', type: 'INT', key: 'PK' },
          { name: 'nom', type: 'VARCHAR(50)', notNull: true },
          { name: 'prenom', type: 'VARCHAR(50)', notNull: true },
          { name: 'matricule', type: 'VARCHAR(20)', notNull: true },
          { name: 'date_engagement', type: 'DATE' },
          { name: 'id_bataillon', type: 'VARCHAR(10)', key: 'FK', ref: 'Bataillon(id_bataillon)' }
        ]
      }
    ],
    setupSql: [
      "CREATE TABLE Officier (id_officier INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT NOT NULL, prenom TEXT NOT NULL, grade TEXT NOT NULL DEFAULT 'Lieutenant', date_nomination TEXT);",
      'CREATE TABLE Bataillon (id_bataillon TEXT PRIMARY KEY, type_bataillon TEXT NOT NULL, nbr_effectif INTEGER NOT NULL, id_officier INTEGER NOT NULL UNIQUE REFERENCES Officier(id_officier));',
      'CREATE TABLE Soldat (id_soldat INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT NOT NULL, prenom TEXT NOT NULL, matricule TEXT NOT NULL, date_engagement TEXT, id_bataillon TEXT NOT NULL REFERENCES Bataillon(id_bataillon));',
      'CREATE TABLE Journal_Soldat (id_log INTEGER PRIMARY KEY AUTOINCREMENT, id_soldat INTEGER, remarque TEXT, date_log TEXT DEFAULT CURRENT_TIMESTAMP);',
      "INSERT INTO Officier (nom, prenom, grade, date_nomination) VALUES ('Mansouri','Tariq','Capitaine','2018-05-12'),('Bennani','Adil','Commandant','2014-09-01'),('El Amrani','Samir','Lieutenant','2022-03-20');",
      "INSERT INTO Bataillon VALUES ('BAT-01','Infanterie',320,1),('BAT-02','Génie',180,2),('BAT-03','Transmission',140,3);",
      "INSERT INTO Soldat (nom, prenom, matricule, date_engagement, id_bataillon) VALUES ('Idrissi','Bilal','SD201','2021-06-15','BAT-01'),('Tahiri','Anas','SD202','1964-04-10','BAT-02'),('Kabbaj','Mehdi','SD203','2023-01-08','BAT-03');"
    ].join('\n')
  },
  scratch: {
    id: 'scratch',
    name: 'Nouvelle base (vide)',
    description: 'Base vierge : créez vos propres tables avec CREATE TABLE et observez le schéma ER se dessiner en direct.',
    defaultQuery: "-- Créez vos tables et exécutez (Ctrl+Entrée) pour les voir apparaître sur le schéma ER\nCREATE TABLE etudiant (\n  id_etud INTEGER PRIMARY KEY,\n  nom     VARCHAR(50) NOT NULL,\n  filiere VARCHAR(40)\n);\n\nCREATE TABLE inscription (\n  id_insc INTEGER PRIMARY KEY,\n  id_etud INTEGER NOT NULL REFERENCES etudiant(id_etud),\n  module  VARCHAR(60) NOT NULL,\n  note    DECIMAL(4,2)\n);\n\nINSERT INTO etudiant VALUES (1, 'Alaoui', 'Informatique'), (2, 'Bennani', 'Informatique');\nINSERT INTO inscription VALUES (1, 1, 'Bases de Données', 16.5), (2, 2, 'Bases de Données', 15.0);\n\nSELECT e.nom, i.module, i.note\nFROM etudiant e\nJOIN inscription i ON e.id_etud = i.id_etud;",
    tables: [],
    setupSql: ''
  }
};
