window.BDD_EXAMS = [
  {
    id: 'exam-2026',
    title: 'Examen Normale : Bases de Données Avancées (2025-2026)',
    session: 'Université Abdelmalek Essaâdi · FST Tétouan · MI-I S5 · Session Principale',
    dataset: 'caserne',
    exercises: [
      {
        title: 'Exercice 1 : Questions de cours (Q1 à Q7)',
        statement: `1. **Q1.** Quelle différence faites-vous entre **Data Warehouse** et **Data Lake** ?
2. **Q2.** Quel est le rôle d’un **index** dans un SGBD ?
3. **Q3.** Comment les données sont-elles enregistrées et structurées dans un fichier **CSV** ?
4. **Q4.** À quoi fait référence l’encodage **UTF-8** ?
5. **Q5.** Quand est-il recommandé d’utiliser un **SGBD non relationnel (NoSQL)** ?
6. **Q6.** Dans quel contexte le choix de **SQLite** est-il préférable ? Justifiez.
7. **Q7.** Quelles sont les utilités des contraintes : (1) \`ON UPDATE CASCADE\`, (2) \`ON DELETE RESTRICT\` ?`,
        correction: `- **Q1.** Le **Data Warehouse** stocke des données *structurées, nettoyées et historisées* en **Schema-on-Write** pour le reporting BI ; le **Data Lake** stocke des données *brutes de tout type* (structurées, semi-structurées, non structurées) en **Schema-on-Read** pour la Data Science / IA.
- **Q2.** Un **index** (souvent B-Tree) accélère fortement les recherches (\`WHERE\`, \`JOIN\`, \`ORDER BY\`) en évitant un balayage complet de la table (*Full Table Scan*), au prix d’un léger surcoût en stockage et en écriture.
- **Q3.** Un fichier **CSV** (*Comma-Separated Values*) est un fichier texte brut tabulaire : chaque ligne correspond à un enregistrement, la 1re ligne contient généralement les en-têtes de colonnes, et les valeurs sont séparées par un délimiteur (\`,\` ou \`;\`).
- **Q4.** **UTF-8** est un standard d’encodage Unicode à longueur variable (1 à 4 octets), rétrocompatible ASCII, capable de représenter tous les caractères du monde (accents, arabe, symboles) sans corruption.
- **Q5.** On recommande un **SGBD NoSQL** lorsque les données sont semi-structurées ou non structurées, que le schéma évolue souvent, ou que les volumes/débits (3V Big Data) exigent une **scalabilité horizontale** massive.
- **Q6.** **SQLite** est idéal pour les applications **embarquées, mobiles (Android/iOS), desktop locales ou prototypes** : il ne nécessite aucun serveur ni configuration, et stocke toute la base dans un seul fichier portable.
- **Q7.** **(1) \`ON UPDATE CASCADE\`** propage automatiquement toute modification d’une clé primaire parente vers les clés étrangères enfants. **(2) \`ON DELETE RESTRICT\`** interdit la suppression d’une ligne parente tant qu’au moins une ligne enfant la référence (garantit l’intégrité référentielle).`
      },
      {
        title: 'Exercice 2 : Conception Merise : Cabinet Médical (MCD & MLD)',
        statement: `Entités :
- \`Medecin(id_medecin, nom, prenom, specialite, telephone)\`
- \`Patient(id_patient, nom, prenom, date_naissance, sexe, telephone)\`
- \`Ordonnance(id_ordonnance, date_ordonnance, observations)\`
- \`Medicament(id_medicament, nom_medicament, forme, dosage)\`

**Règles :** Chaque patient peut consulter plusieurs médecins. Lors d’une consultation, un médecin établit une ordonnance pour un patient. Une ordonnance contient un ou plusieurs médicaments, et un même médicament peut apparaître dans plusieurs ordonnances.

**Q1.** Établir le **MCD**. · **Q2.** Établir le **MLD**.`,
        correction: `:::diagram
type: class
title: MLD : Cabinet Médical (Merise)
class med "MEDECIN" [accent]
  field "+ PK id_medecin : INT"
  field "+ nom, prenom : VARCHAR"
  field "+ specialite, telephone : VARCHAR"
class pat "PATIENT" [teal]
  field "+ PK id_patient : INT"
  field "+ nom, prenom : VARCHAR"
  field "+ date_naissance, sexe"
class ord "ORDONNANCE" [amber]
  field "+ PK id_ordonnance : INT"
  field "+ date_ordonnance : DATE"
  field "+ FK id_medecin : INT"
  field "+ FK id_patient : INT"
class cont "CONTENIR" [slate]
  field "+ PK,FK id_ordonnance : INT"
  field "+ PK,FK id_medicament : INT"
  field "+ posologie / quantite"
class drug "MEDICAMENT" [green]
  field "+ PK id_medicament : INT"
  field "+ nom_medicament, forme, dosage"

med -- ord : 0..N rédige (1,1)
pat -- ord : 0..N reçoit (1,1)
ord -- cont : 1..N
drug -- cont : 0..N
:::

**Modèle Logique de Données (MLD) :**
- \`MEDECIN(\` **id_medecin**, nom, prenom, specialite, telephone \`)\`
- \`PATIENT(\` **id_patient**, nom, prenom, date_naissance, sexe, telephone \`)\`
- \`ORDONNANCE(\` **id_ordonnance**, date_ordonnance, observations, *#id_medecin*, *#id_patient* \`)\`
- \`MEDICAMENT(\` **id_medicament**, nom_medicament, forme, dosage \`)\`
- \`CONTENIR(\` ***#id_ordonnance***, ***#id_medicament*** \`)\` *(table issue de la relation N:N entre Ordonnance et Medicament)*.`
      },
      {
        title: 'Exercice 3 : SQL : Caserne Militaire (7 requêtes)',
        statement: `Tables : \`Officier(id_officier, nom, prenom, grade, date_nomination)\`, \`Bataillon(id_bataillon, type_bataillon, nbr_effectif, #id_officier)\`, \`Soldat(id_soldat, nom, prenom, matricule, date_engagement, #id_bataillon)\`.

Écrire les requêtes SQL pour :
1. Créer la base \`Caserne\` ;
2. Créer la table \`Bataillon\` ;
3. Insérer un enregistrement dans \`Officier\` ;
4. Mettre à jour le matricule \`SD201\` en \`ST3108\` ;
5. Supprimer les soldats engagés avant le \`1966-01-01\` ;
6. Afficher tous les officiers accompagnés de leurs bataillons ;
7. Créer un **Trigger** \`AFTER INSERT\` sur \`Soldat\` journalisant l’identifiant et la remarque \`'soldat ajouté avec succès'\`.`,
        correction: `\`\`\`sql
-- 1. Création de la base
CREATE DATABASE IF NOT EXISTS Caserne CHARACTER SET utf8mb4;
USE Caserne;

-- 2. Création de la table Bataillon
CREATE TABLE Bataillon (
  id_bataillon   VARCHAR(10) PRIMARY KEY,
  type_bataillon VARCHAR(50) NOT NULL,
  nbr_effectif   INT NOT NULL,
  id_officier    INT NOT NULL UNIQUE,
  CONSTRAINT fk_bat_off FOREIGN KEY (id_officier) REFERENCES Officier(id_officier)
);

-- 3. Insertion dans Officier (grade utilise la valeur par défaut 'Lieutenant')
INSERT INTO Officier (nom, prenom, date_nomination)
VALUES ('Alami', 'Karim', '2025-09-01');

-- 4. Mise à jour du matricule
UPDATE Soldat SET matricule = 'ST3108' WHERE matricule = 'SD201';

-- 5. Suppression des soldats engagés avant 1966-01-01
DELETE FROM Soldat WHERE date_engagement < '1966-01-01';

-- 6. Officiers accompagnés de leurs bataillons
SELECT o.nom, o.prenom, o.grade, b.id_bataillon, b.type_bataillon, b.nbr_effectif
FROM Officier o
LEFT JOIN Bataillon b ON o.id_officier = b.id_officier;

-- 7. Trigger AFTER INSERT sur Soldat (MySQL)
DELIMITER $$
CREATE TRIGGER trg_soldat_after_insert
AFTER INSERT ON Soldat
FOR EACH ROW
BEGIN
  INSERT INTO Journal_Soldat (id_soldat, remarque)
  VALUES (NEW.id_soldat, 'soldat ajouté avec succès');
END$$
DELIMITER ;
\`\`\``,
        sampleQuery: "UPDATE Soldat SET matricule = 'ST3108' WHERE matricule = 'SD201';\nDELETE FROM Soldat WHERE date_engagement < '1966-01-01';\nSELECT o.nom, o.prenom, o.grade, b.id_bataillon, b.type_bataillon, s.matricule AS soldat_matricule\nFROM Officier o\nLEFT JOIN Bataillon b ON o.id_officier = b.id_officier\nLEFT JOIN Soldat s ON b.id_bataillon = s.id_bataillon;"
      }
    ]
  }
];
