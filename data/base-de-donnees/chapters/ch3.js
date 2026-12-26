window.BDD_CHAPTERS = window.BDD_CHAPTERS || [];
window.BDD_CHAPTERS.push({
  id: 'ch3',
  number: 3,
  title: 'Manipuler les Données en SQL',
  duration: '4 h 30',
  tag: 'LDD · LMD · Administration',
  description: 'Maîtriser le Langage de Définition de Données (LDD), les contraintes d’intégrité référentielle, les requêtes LMD (SELECT, JOIN, GROUP BY, sous-requêtes, UNION) et l’administration des privilèges.',
  topics: [
    {
      id: 'ch3-ldd',
      title: 'LDD : Création de tables, types et contraintes d’intégrité',
      content: `## L'essentiel

- Le **LDD (Langage de Définition de Données)** structure la base : \`CREATE\`, \`ALTER\`, \`DROP\`, \`TRUNCATE\`.
- Sous MySQL/MariaDB, le moteur **InnoDB** est requis pour supporter les **clés étrangères** et les **transactions ACID** (contrairement à \`MyISAM\`).
- **Contraintes d’intégrité** : \`PRIMARY KEY\`, \`FOREIGN KEY ... REFERENCES\`, \`NOT NULL\`, \`UNIQUE\`, \`DEFAULT\`, \`CHECK\`.
- **Actions référentielles** :
  - \`ON UPDATE CASCADE\` : si la clé primaire parente change, toutes les clés étrangères enfants sont mises à jour automatiquement.
  - \`ON DELETE RESTRICT\` (ou \`NO ACTION\`) : **empêche** la suppression d’une ligne parente tant que des lignes enfants la référencent.
  - \`ON DELETE CASCADE\` : supprime automatiquement les lignes enfants associées.
  - \`ON DELETE SET NULL\` : met la FK enfant à \`NULL\`.

## Exemple LDD complet

\`\`\`sql
CREATE TABLE departements (
  id_dept INT PRIMARY KEY AUTO_INCREMENT,
  nom     VARCHAR(60) NOT NULL UNIQUE,
  ville   VARCHAR(60) DEFAULT 'Tétouan'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE employes (
  id_emp   INT PRIMARY KEY AUTO_INCREMENT,
  nom      VARCHAR(50) NOT NULL,
  salaire  DECIMAL(10,2) CHECK (salaire >= 0),
  id_dept  INT NOT NULL,
  CONSTRAINT fk_emp_dept FOREIGN KEY (id_dept)
    REFERENCES departements(id_dept)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);
\`\`\`

:::exam À retenir pour l’examen
Savoir distinguer précisément \`ON UPDATE CASCADE\` (propagation d’une modification de PK vers les FK) et \`ON DELETE RESTRICT\` (blocage de la suppression pour éviter les enregistrements orphelins).
:::`,
      dataset: 'entreprise',
      sampleQuery: 'SELECT name, sql FROM sqlite_master WHERE type = \'table\';'
    },
    {
      id: 'ch3-lmd-select',
      title: 'LMD : INSERT, UPDATE, DELETE, SELECT, Jointures et Agrégations',
      content: `## L'essentiel

- **LMD** : \`INSERT INTO\`, \`UPDATE ... SET ... WHERE\`, \`DELETE FROM ... WHERE\`, et \`SELECT\`.
- **Ordre logique d’exécution d’un \`SELECT\`** (différent de l’ordre d’écriture !) :
  1. \`FROM\` / \`JOIN\`
  2. \`WHERE\` (filtre les lignes **avant** regroupement)
  3. \`GROUP BY\` (forme les groupes)
  4. \`HAVING\` (filtre les **groupes** après agrégation)
  5. \`SELECT\` (projections et fonctions \`COUNT\`, \`SUM\`, \`AVG\`, \`MIN\`, \`MAX\`)
  6. \`DISTINCT\` → \`ORDER BY\` → \`LIMIT\`

## Pipeline logique d'une requête SELECT

:::diagram
dir: LR
node from "FROM / JOIN" [slate]
  sub: Tables & jointures
node where "WHERE" [amber]
  sub: Filtre lignes
node grp "GROUP BY" [accent]
  sub: Regroupement
node hav "HAVING" [teal]
  sub: Filtre groupes
node sel "SELECT / ORDER" [green]
  sub: Projection & tri

from -> where : Lignes brutes
where -> grp : Lignes retenues
grp -> hav : Agrégats
hav -> sel : Résultat final
:::

## Types de jointures

| Jointure | Résultat |
|---|---|
| \`INNER JOIN\` | Uniquement les paires qui matchent dans les deux tables |
| \`LEFT JOIN\` | Toutes les lignes de gauche + correspondances de droite (\`NULL\` sinon) |
| \`RIGHT JOIN\` | Toutes les lignes de droite + correspondances de gauche |
| \`CROSS JOIN\` | Produit cartésien (toutes les combinaisons) |

\`\`\`sql
-- Départements avec leur effectif et salaire moyen (si moyenne > 8000)
SELECT d.nom AS departement,
       COUNT(e.id_emp) AS effectif,
       ROUND(AVG(e.salaire), 2) AS salaire_moyen
FROM departements d
LEFT JOIN employes e ON d.id_dept = e.id_dept
GROUP BY d.id_dept, d.nom
HAVING AVG(e.salaire) > 8000
ORDER BY salaire_moyen DESC;
\`\`\`

:::piege Pièges classiques
- **\`WHERE\` vs \`HAVING\`** : impossible d’écrire \`WHERE COUNT(*) > 2\` : les fonctions d’agrégation vont toujours dans \`HAVING\`.
- **\`NULL\`** : ne jamais tester \`col = NULL\` ; utiliser \`col IS NULL\` ou \`col IS NOT NULL\`.
- **\`UPDATE\` / \`DELETE\` sans \`WHERE\`** : modifie ou vide **toute** la table !
:::`,
      dataset: 'entreprise',
      sampleQuery: 'SELECT d.nom AS departement,\n       COUNT(e.id_emp) AS effectif,\n       ROUND(AVG(e.salaire), 2) AS salaire_moyen\nFROM departements d\nLEFT JOIN employes e ON d.id_dept = e.id_dept\nGROUP BY d.id_dept, d.nom\nORDER BY salaire_moyen DESC;'
    },
    {
      id: 'ch3-admin',
      title: 'Sous-requêtes, UNION et Administration (Utilisateurs & Privilèges)',
      content: `## L'essentiel

- **Sous-requêtes** : une requête imbriquée dans \`WHERE\` (\`IN\`, \`EXISTS\`, \`>\`), \`FROM\` (table dérivée) ou \`SELECT\`.
- **\`UNION\` vs \`UNION ALL\`** : \`UNION\` combine deux résultats de même structure en **supprimant les doublons** ; \`UNION ALL\` conserve tous les doublons (plus rapide).
- **Administration MySQL (DCL)** :
  - \`CREATE USER 'nom'@'localhost' IDENTIFIED BY 'mot_de_passe';\`
  - \`GRANT SELECT, INSERT ON boutique.* TO 'nom'@'localhost';\`
  - \`REVOKE INSERT ON boutique.* FROM 'nom'@'localhost';\`
  - \`SHOW GRANTS FOR 'nom'@'localhost';\` · \`DROP USER 'nom'@'localhost';\`

\`\`\`sql
-- Employés gagnant plus que la moyenne générale (sous-requête scalaire)
SELECT nom, prenom, poste, salaire
FROM employes
WHERE salaire > (SELECT AVG(salaire) FROM employes)
ORDER BY salaire DESC;
\`\`\`

\`\`\`sql
-- Administration des privilèges (MySQL)
CREATE USER 'analyste'@'localhost' IDENTIFIED BY 'Bda2026!';
GRANT SELECT ON boutique.* TO 'analyste'@'localhost';
REVOKE UPDATE, DELETE ON boutique.* FROM 'analyste'@'localhost';
FLUSH PRIVILEGES;
\`\`\``,
      dataset: 'entreprise',
      sampleQuery: 'SELECT nom, prenom, poste, salaire\nFROM employes\nWHERE salaire > (SELECT AVG(salaire) FROM employes)\nORDER BY salaire DESC;'
    }
  ]
});
