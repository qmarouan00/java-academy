window.BDD_TDS = [
  {
    id: 'td1',
    number: 1,
    title: 'TD 1 : SI, Architectures de Données & Big Data',
    chapterRef: 'Chapitre 1',
    summary: 'Analyse d’un SI e-commerce international (ressources, cycle de vie, interopérabilité) et choix d’architecture Data Warehouse vs Data Lake pour un groupe hospitalier.',
    exercises: [
      {
        title: 'Exercice 1 : Système d’Information d’une plateforme e-commerce',
        statement: `Une entreprise de e-commerce internationale gère des millions de commandes quotidiennes via :
- Un site web et une application mobile ;
- Un système de gestion des stocks et de la logistique ;
- Un service de paiement en ligne interfacé avec des banques tierces ;
- Un système de recommandation basé sur l’historique de navigation.

**Questions :**
1. Identifiez au moins deux **ressources humaines, matérielles et immatérielles** de ce SI.
2. Décrivez les **4 étapes du cycle de vie de l’information** (Collecte, Stockage, Traitement, Diffusion) pour une commande client.
3. Pourquoi ce SI doit-il être **interopérable** avec les banques et transporteurs, et quel mécanisme logiciel l’assure ?`,
        correction: `1. **Ressources du SI :**
   - **Humaines** : ingénieurs/développeurs, administrateurs BDD/réseau, livreurs, agents du service client.
   - **Matérielles** : serveurs de bases de données, smartphones/PC clients, capteurs GPS des livreurs, terminaux de paiement.
   - **Immatérielles** : code source de la plateforme, base de données produits/clients, algorithme de recommandation, procédures métiers.
2. **Cycle de vie d’une commande :**
   - **Collecte** : saisie du panier, de l’adresse de livraison et du paiement via l’application web/mobile.
   - **Stockage** : enregistrement persistant de la commande (ID unique, horodatage, lignes) dans le SGBDR.
   - **Traitement** : vérification du stock, validation du paiement bancaire, calcul du montant total et mise à jour de l’inventaire.
   - **Diffusion** : envoi de la confirmation au client, transmission du bon de préparation à l’entrepôt et du suivi au transporteur.
3. **Interopérabilité :** indispensable pour valider les paiements en temps réel et suivre les colis sans ressaisie manuelle. Elle est assurée de façon sécurisée et automatisée par des **API web (REST / JSON sur HTTPS)** avec authentification (clés API, OAuth2, chiffrement TLS).`
      },
      {
        title: 'Exercice 2 : Data Warehouse vs Data Lake dans un groupe hospitalier',
        statement: `Une grande chaîne d’hôpitaux produit chaque jour :
- **Données structurées** : facturation, dossiers administratifs, rendez-vous (MySQL/Oracle) ;
- **Données semi-structurées** : flux JSON de capteurs médicaux connectés ;
- **Données non structurées** : radiographies, IRM, comptes-rendus PDF et audio.

**Questions :**
1. Comparez **Data Warehouse** et **Data Lake** (types de données, schéma, outils, utilisateurs).
2. Quelle solution recommander pour les **rapports mensuels de gestion** (taux d’occupation, CA) ?
3. Quelle solution recommander pour entraîner un modèle d’**IA prédictive sur les radiographies** ?`,
        correction: `1. **Comparatif :**
   - **Data Warehouse** : données structurées nettoyées, **Schema-on-Write**, outils ETL + SGBDR/OLAP, utilisé par les analystes métier et décideurs BI.
   - **Data Lake** : données brutes (structurées, semi-structurées, non structurées), **Schema-on-Read**, stockage objet / Hadoop / Spark, utilisé par les Data Scientists et ingénieurs IA.
2. **Rapports mensuels de gestion** → **Data Warehouse** : données financières et administratives structurées, historisées et prêtes pour des requêtes SQL/BI fiables et rapides.
3. **IA sur radiographies (analyse prédictive)** → **Data Lake** : seul capable d’ingérer et conserver les images médicales brutes (non structurées) et les flux JSON en grand volume pour l’entraînement de modèles de Deep Learning.`
      }
    ]
  },
  {
    id: 'td2',
    number: 2,
    title: 'TD 2 : Modélisation d’un Club d’Entraînement',
    chapterRef: 'Chapitre 2',
    summary: 'Modélisation conceptuelle et passage au modèle relationnel tabulaire pour la gestion des adhérents, programmes d’entraînement, sessions et inscriptions.',
    exercises: [
      {
        title: 'Conception MCD → MLD : Gestion d’un club d’entraînement',
        statement: `Un club d’entraînement gère ses **adhérents** (CIN, nom, prénom, date de naissance, adresse, ville, niveau sportif) et son catalogue de **programmes d’entraînement** (code programme, titre, description, tarif) déclinés en **sessions** (code session, date début, date fin, lieu).
Un adhérent s’inscrit à une ou plusieurs sessions en précisant le **type d’entraînement** (*présentiel* ou *à distance*) et la **date d’inscription**.

**Travail demandé :**
1. Identifier les entités, leurs clés primaires et les associations avec cardinalités.
2. Établir le Modèle Logique de Données (MLD) normalisé en 3FN.`,
        correction: `:::diagram
type: class
title: MLD : Club d'entraînement (3FN)
class adh "ADHERENT" [accent]
  field "+ PK cin : VARCHAR(15)"
  field "+ nom, prenom : VARCHAR"
  field "+ date_naissance : DATE"
  field "+ ville, niveau : VARCHAR"
class prog "PROGRAMME" [green]
  field "+ PK code_prog : VARCHAR(10)"
  field "+ titre : VARCHAR(80)"
  field "+ tarif : DECIMAL(8,2)"
class sess "SESSION" [teal]
  field "+ PK code_sess : VARCHAR(10)"
  field "+ date_debut, date_fin : DATE"
  field "+ FK code_prog : VARCHAR(10)"
class insc "INSCRIPTION" [amber]
  field "+ PK,FK cin : VARCHAR(15)"
  field "+ PK,FK code_sess : VARCHAR(10)"
  field "+ type_entrainement : VARCHAR"
  field "+ date_inscription : DATE"

prog -- sess : 1..N propose
adh -- insc : 1..N effectue
sess -- insc : 1..N reçoit
:::

**Schéma relationnel (MLD) :**
- \`ADHERENT(\` **cin**, nom, prenom, date_naissance, adresse, ville, niveau_sportif \`)\`
- \`PROGRAMME(\` **code_prog**, titre, description, tarif \`)\`
- \`SESSION(\` **code_sess**, date_debut, date_fin, lieu, *#code_prog* \`)\`
- \`INSCRIPTION(\` ***#cin***, ***#code_sess***, type_entrainement, date_inscription \`)\``
      }
    ]
  },
  {
    id: 'td3',
    number: 3,
    title: 'TD 3 : Schéma Centre de Formation (Workbench & MariaDB)',
    chapterRef: 'Chapitre 2 & 3',
    summary: 'Création du schéma physique sous MySQL Workbench (tables etudiant, formation, specialite, session), gestion des cardinalités et export SQL compatible MariaDB.',
    exercises: [
      {
        title: 'Forward Engineering MySQL Workbench → MariaDB / phpMyAdmin',
        statement: `À partir du modèle logique d’un **centre de formation** composé des tables \`etudiant\`, \`formation\`, \`specialite\` et \`session\` :
1. Créer le schéma et les 4 tables sous MySQL Workbench avec leurs cardinalités.
2. Générer le script SQL (*Forward Engineer*) et l’adapter pour une importation propre sous **MariaDB / phpMyAdmin**.`,
        correction: `**Étapes clés de la solution :**
1. Définir le schéma \`centre_formation\` dans MySQL Workbench et ajouter les 4 tables (\`specialite\`, \`formation\`, \`session\`, \`etudiant\`) avec clés primaires et clés étrangères.
2. **Point d’attention compatibilité MariaDB** : lors de l’export depuis MySQL Workbench 8.x, supprimer le mot-clé \`VISIBLE\` sur les index ainsi que les spécificateurs superflus si MariaDB rejette la syntaxe, puis importer dans **phpMyAdmin**.
3. **À retenir sur MariaDB** : créé en 2009 par les fondateurs d’origine de MySQL (Michael « Monty » Widenius) comme *drop-in replacement* 100 % open-source de MySQL.`
      }
    ]
  }
];
