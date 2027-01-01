window.BDD_CHAPTERS = window.BDD_CHAPTERS || [];
window.BDD_CHAPTERS.push({
  id: 'ch2',
  number: 2,
  title: 'Modélisation des Bases de Données',
  duration: '4 h 00',
  tag: 'SGBD · MCD · Normalisation',
  description: 'Maîtriser le rôle d’un SGBD, la démarche de modélisation (MCD/UML, classes d’association, cardinalités), le passage au Modèle Logique (MLD) et la normalisation (1FN, 2FN, 3FN, BCNF).',
  topics: [
    {
      id: 'ch2-sgbd',
      title: 'Intérêt des BDD, SGBD, CSV et encodage UTF-8',
      content: `## L'essentiel

- Une **Base de Données (BDD)** est un entrepôt structuré de données persistantes destinées à être interrogées par des programmes applicatifs.
- Le **SGBD** (*Système de Gestion de Base de Données*, ex. MySQL, MariaDB, PostgreSQL, Oracle, SQLite) joue le rôle d’intermédiaire : il garantit **persistance**, **intégrité**, **accès concurrent**, **sécurité** et **indépendance logique/physique**.
- **CSV (*Comma-Separated Values*)** : fichier texte tabulaire où chaque ligne représente un enregistrement et les colonnes sont séparées par un délimiteur (\`,\` ou \`;\`). Utile pour l’échange (ex. jeu de données *NeoNomade* de la Ville de Paris), mais sans contraintes d’intégrité ni gestion multi-utilisateurs.
- **UTF-8** : codage de caractères Unicode à longueur variable (1 à 4 octets) compatible ASCII, indispensable pour stocker correctement accents, arabe, symboles et caractères internationaux (\`utf8mb4\` sous MySQL).

## Choisir le bon SGBD

| SGBD | Forces principales | Contexte privilégié |
|---|---|---|
| **MySQL / MariaDB** | Open-source, rapide, pile LAMP/LEMP | Applications web, e-commerce, enseignement S5 |
| **PostgreSQL** | Très riche SQL standard, JSONB, SIG | Systèmes critiques, analytique avancée |
| **SQLite** | **Sans serveur**, 1 seul fichier local, léger | Applications mobiles, embarqué, prototypes, tests locaux |
| **MongoDB (NoSQL)** | Documents JSON flexibles, scalabilité horizontale | Données semi-structurées, catalogues variables, Big Data |

:::exam À retenir pour l’examen
**Pourquoi choisir SQLite ?** Zéro administration, aucun serveur à installer, base stockée dans un unique fichier portable : parfait pour le mobile (Android/iOS), les logiciels embarqués ou les tests rapides, mais inadapté aux fortes écritures concurrentes multi-serveurs.
:::

:::source Support officiel · Chapitre 2 : SGBD & Structure des données (Diapos 20 & 42)
- assets/bdd/cours/ch2-p20-sgbd.webp | Diapo 20 : Le SGBD comme intermédiaire entre applications et données
- assets/bdd/cours/ch2-p42-sgbdr-nosql.webp | Diapo 42 : Choisir entre SGBDR (structuré) et NoSQL (non structuré)
:::`,
      dataset: 'entreprise'
    },
    {
      id: 'ch2-mcd-mld',
      title: 'Modélisation Conceptuelle (MCD / UML), Cardinalités & Classes d’association',
      content: `## L'essentiel

- La modélisation suit 3 niveaux d’abstraction :
  1. **MCD (Conceptuel)** : entités, attributs, identifiants et associations (indépendant du SGBD).
  2. **MLD (Logique)** : traduction en **tables relationnelles** avec **clés primaires (PK)** et **clés étrangères (FK)**.
  3. **MPD (Physique)** : types SQL exacts (\`INT\`, \`VARCHAR\`, \`DATE\`), contraintes, moteur (\`InnoDB\`) et index.
- Une **classe d’association** (ou table de jonction) apparaît dès qu’une relation est de type **N:N** (\`0,N / 0,N\` ou \`1,N / 1,N\`), et porte éventuellement ses propres attributs (ex. \`quantite\` dans \`ligne_commande\`, ou \`date_tournage\` dans *NeoNomade*).

## Exemple de schéma relationnel (Boutique)

:::diagram
type: class
title: Schéma MLD : Boutique (1:N et N:N)
class client "CLIENT" [accent]
  field "+ PK id_client : INT"
  field "+ nom : VARCHAR(50)"
  field "+ ville : VARCHAR(50)"
class commande "COMMANDE" [teal]
  field "+ PK id_commande : INT"
  field "+ FK id_client : INT"
  field "+ date_commande : DATE"
  field "+ statut : VARCHAR(20)"
class ligne "LIGNE_COMMANDE" [amber]
  field "+ PK,FK id_commande : INT"
  field "+ PK,FK id_produit : INT"
  field "+ quantite : INT"
class produit "PRODUIT" [green]
  field "+ PK id_produit : INT"
  field "+ designation : VARCHAR(100)"
  field "+ prix_unitaire : NUMERIC"

client -- commande : 1..N passe
commande -- ligne : 1..N contient
produit -- ligne : 1..N figure
:::

## Règles de passage MCD → MLD

| Cardinalité MCD | Traduction en MLD |
|---|---|
| **1,1 / 0,N** (ou **1,N**) | La PK du côté \`N\` migre comme **FK** dans la table du côté \`1,1\`. |
| **0,N / 0,N** (ou **1,N / 1,N**) | Création d’une **table d’association** dont la PK est composée des deux FK (+ attributs portés). |
| **1,1 / 0,1** | La PK du côté \`0,1\` migre en **FK UNIQUE** dans la table du côté \`1,1\`. |

:::source Support officiel · Chapitre 2 : MCD, Multiplicités, MLD & Classes d’association (Diapos 63, 112, 186 & 193)
- assets/bdd/cours/ch2-p63-mcd-mld-mpd.webp | Diapo 63 : Synthèse des 3 niveaux de modélisation (MCD, MLD, MPD)
- assets/bdd/cours/ch2-p112-multiplicites.webp | Diapo 112 : Modélisation UML avec multiplicités (0..1, 1..*, *)
- assets/bdd/cours/ch2-p186-regles-mld.webp | Diapo 186 : Règles de passage des associations vers le MLD relationnel
- assets/bdd/cours/ch2-p193-classe-assoc.webp | Diapo 193 : Traduction d’une classe d’association en table relationnelle
- assets/bdd/tds/td2-enonce.webp | TD 2 Officiel : Modélisation d’un club d’entraînement
- assets/bdd/tds/td3-workbench.webp | TD 3 Officiel (Corrigé) : Diagramme EER sous MySQL Workbench
:::`,
      dataset: 'boutique'
    },
    {
      id: 'ch2-normalisation',
      title: 'Dépendances fonctionnelles et Formes Normales (1FN, 2FN, 3FN, BCNF)',
      content: `## L'essentiel

- La **normalisation** élimine les **redondances** et les **anomalies** (d’insertion, de mise à jour et de suppression).
- **Dépendance fonctionnelle (DF)** \`A → B\` : connaître la valeur de \`A\` détermine de manière unique la valeur de \`B\`.
- **1FN (Première Forme Normale)** : chaque attribut contient une valeur **atomique** (pas de listes ni de groupes répétitifs) et la table possède une clé primaire.
- **2FN (Deuxième Forme Normale)** : être en 1FN + tout attribut non-clé dépend de **toute** la clé primaire (pas de dépendance partielle sur une clé composée).
- **3FN (Troisième Forme Normale)** : être en 2FN + aucune **dépendance transitive** entre attributs non-clés (\`PK → A → B\` interdit : extraire \`(A, B)\` dans sa propre table).
- **BCNF (Boyce-Codd)** : pour toute DF non triviale \`X → Y\`, \`X\` doit être une **super-clé**.

## Chaîne de normalisation

:::diagram
dir: LR
node fn1 "1FN" [slate]
  sub: Attributs atomiques + PK
node fn2 "2FN" [accent]
  sub: Zéro DF partielle
node fn3 "3FN" [teal]
  sub: Zéro DF transitive
node bcnf "BCNF" [green]
  sub: Tout déterminant = clé

fn1 -> fn2 : Clé composée
fn2 -> fn3 : Transitivité
fn3 -> bcnf : Déterminants
:::

:::piege Piège classique d’examen
Une table ayant une **clé primaire simple** (1 seule colonne) et en 1FN est **automatiquement en 2FN**, car une dépendance partielle ne peut exister que sur une **clé primaire composée**. Vérifiez alors immédiatement la **3FN** (ex. \`id_emp → id_dept → nom_dept\`).
:::

:::source Support officiel · Chapitre 2 : Formes Normales 1FN à BCNF (Diapos 202, 204 & 205)
- assets/bdd/cours/ch2-p202-1fn.webp | Diapo 202 : Première Forme Normale (1FN) et atomicité des attributs
- assets/bdd/cours/ch2-p204-3fn.webp | Diapo 204 : Troisième Forme Normale (3FN) et dépendances transitives
- assets/bdd/cours/ch2-p205-bcnf.webp | Diapo 205 : Forme Normale de Boyce-Codd (BCNF / FNBC)
:::`,
      dataset: 'entreprise'
    }
  ]
});
