window.BDD_CHAPTERS = window.BDD_CHAPTERS || [];
window.BDD_CHAPTERS.push({
  id: 'ch4',
  number: 4,
  title: 'Programmation Procédurale SQL',
  duration: '2 h 30',
  tag: 'Variables · Contrôle · Blocs',
  description: 'Maîtriser les bases du langage procédural MySQL : délimiteurs, blocs BEGIN...END, déclaration et affectation de variables, et structures de contrôle (IF, CASE, WHILE, REPEAT, LOOP).',
  topics: [
    {
      id: 'ch4-blocs-vars',
      title: 'Structure d’un bloc procédural, DELIMITER et variables',
      content: `## L'essentiel

- SQL standard est **déclaratif** (*quoi* obtenir) ; la programmation procédurale MySQL ajoute variables, conditions et boucles (*comment* traiter) directement dans le SGBD.
- **\`DELIMITER $$\`** : obligatoire avant de créer une procédure, fonction ou déclencheur afin que le serveur ne coupe pas le bloc au premier \`;\` interne. On rétablit \`DELIMITER ;\` à la fin.
- **Deux types de variables** :
  - **Variables locales** : déclarées en tout début de bloc \`BEGIN ... END\` avec \`DECLARE nom TYPE [DEFAULT val];\` (visibles uniquement dans ce bloc).
  - **Variables de session** : préfixées par \`@\` (ex. \`SET @total = 0;\`), vivent toute la durée de la connexion client.
- **Affectation** : \`SET v = expr;\` ou \`SELECT col INTO v FROM table WHERE ...;\` (doit retourner **au plus une ligne**).

## Anatomie d'un bloc procédural MySQL

\`\`\`sql
DELIMITER $$
CREATE PROCEDURE demo_variables()
BEGIN
  -- 1. Déclarations obligatoirement en tête de bloc
  DECLARE v_nb_emp INT DEFAULT 0;
  DECLARE v_moy    DECIMAL(10,2);

  -- 2. Affectation depuis une requête
  SELECT COUNT(*), AVG(salaire)
  INTO v_nb_emp, v_moy
  FROM employes;

  -- 3. Restitution
  SELECT v_nb_emp AS effectif, ROUND(v_moy, 2) AS salaire_moyen;
END$$
DELIMITER ;

CALL demo_variables();
\`\`\`

:::piege Piège classique
En MySQL, toutes les instructions \`DECLARE\` (variables, conditions, curseurs, handlers) doivent impérativement figurer **au début du bloc \`BEGIN\`**, dans cet ordre précis : **1. Variables → 2. Curseurs → 3. Handlers**.
:::

:::source Support officiel · Chapitre 4 : Blocs procéduraux & Variables MySQL (Diapos 5 & 11)
- assets/bdd/cours/ch4-p05-bloc.webp | Diapo 5 : Structure générale d’un bloc BEGIN ... END
- assets/bdd/cours/ch4-p11-variables.webp | Diapo 11 : Déclaration des variables scalaires locales (DECLARE)
:::`,
      dataset: 'entreprise'
    },
    {
      id: 'ch4-controle',
      title: 'Structures de contrôle : IF, CASE, WHILE, REPEAT et LOOP',
      content: `## L'essentiel

- **Conditions** :
  - \`IF cond THEN ... ELSEIF cond2 THEN ... ELSE ... END IF;\`
  - \`CASE expr WHEN v1 THEN ... WHEN v2 THEN ... ELSE ... END CASE;\`
- **Boucles** :
  - **\`WHILE cond DO ... END WHILE;\`** : test **avant** chaque itération (0 ou N tours).
  - **\`REPEAT ... UNTIL cond END REPEAT;\`** : test **après** chaque itération (au moins 1 tour ; s’arrête quand \`cond\` devient **VRAIE**).
  - **\`label: LOOP ... IF cond THEN LEAVE label; END IF; END LOOP label;\`** : boucle libre contrôlée par \`LEAVE\` (sortir) et \`ITERATE\` (itération suivante).

## Comparaison des boucles procédurales

| Boucle | Moment du test | Exécution minimale | Condition d'arrêt |
|---|---|---|---|
| \`WHILE\` | En entrée | 0 fois | Condition devient **FAUSSE** |
| \`REPEAT ... UNTIL\` | En sortie | 1 fois | Condition devient **VRAIE** |
| \`LOOP\` | Manuel (\`LEAVE\`) | 1 fois | Instruction \`LEAVE etiquette;\` |

\`\`\`sql
DELIMITER $$
CREATE FUNCTION categorie_salaire(p_sal DECIMAL(10,2))
RETURNS VARCHAR(20)
DETERMINISTIC
BEGIN
  IF p_sal >= 14000 THEN
    RETURN 'Senior / Direction';
  ELSEIF p_sal >= 8000 THEN
    RETURN 'Confirmé';
  ELSE
    RETURN 'Junior';
  END IF;
END$$
DELIMITER ;
\`\`\`

:::source Support officiel · Chapitre 4 : Structures conditionnelles & boucles (Diapos 21 & 25)
- assets/bdd/cours/ch4-p21-if.webp | Diapo 21 : Structure conditionnelle IF / ELSEIF / ELSE / END IF
- assets/bdd/cours/ch4-p25-while.webp | Diapo 25 : Boucle répétitive WHILE ... DO ... END WHILE
:::`,
      dataset: 'entreprise',
      sampleQuery: "SELECT nom, prenom, salaire,\n       CASE\n         WHEN salaire >= 14000 THEN 'Senior / Direction'\n         WHEN salaire >= 8000 THEN 'Confirmé'\n         ELSE 'Junior'\n       END AS categorie\nFROM employes\nORDER BY salaire DESC;"
    }
  ]
});
