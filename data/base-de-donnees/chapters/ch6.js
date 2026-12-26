window.BDD_CHAPTERS = window.BDD_CHAPTERS || [];
window.BDD_CHAPTERS.push({
  id: 'ch6',
  number: 6,
  title: 'Bases de Données NoSQL & MongoDB',
  duration: '3 h 30',
  tag: 'Documents · CRUD · mongosh',
  description: 'Comprendre les limites des SGBDR face aux 3V du Big Data, les 4 familles NoSQL, la modélisation par documents BSON/JSON et les opérations CRUD et d’agrégation avec MongoDB (mongosh).',
  topics: [
    {
      id: 'ch6-nosql-intro',
      title: 'Pourquoi NoSQL ? Limites des SGBDR et 4 familles NoSQL',
      content: `## L'essentiel

- Les SGBDR excellent pour les données fortement structurées et transactionnelles (ACID), mais montrent leurs limites face aux **3V du Big Data** (Volume, Vélocité, Variété) : schéma rigide, jointures coûteuses et scalabilité horizontale difficile.
- **NoSQL (*Not Only SQL*)** privilégie la **flexibilité de schéma** (*schema-less*), la **scalabilité horizontale** (*sharding* sur cluster de serveurs) et la haute disponibilité.
- **Les 4 grandes familles NoSQL** :
  1. **Clé-Valeur** (*Redis, DynamoDB*) : ultra-rapide, cache, sessions.
  2. **Orienté Documents** (*MongoDB, CouchDB*) : documents JSON/BSON imbriqués, très polyvalent.
  3. **Orienté Colonnes** (*Cassandra, HBase*) : analytique massive, séries temporelles.
  4. **Orienté Graphes** (*Neo4j*) : réseaux sociaux, recommandations, détection de fraude.

## Correspondance Relationnel vs MongoDB

| Concept SQL (SGBDR) | Équivalent MongoDB |
|---|---|
| Base de données (*Database*) | Base de données (*Database*) |
| Table | **Collection** |
| Ligne (*Tuple / Row*) | **Document** (JSON / BSON) |
| Colonne | **Champ** (*Field*) |
| Clé primaire (\`PK\`) | \`_id\` (généré automatiquement : \`ObjectId\`) |
| Jointure (\`JOIN\`) | **Imbrication** (*Embedding*) ou **Référence** (\`$lookup\`) |`,
      dataset: 'entreprise'
    },
    {
      id: 'ch6-mongodb-crud',
      title: 'Modélisation Document et Opérations CRUD avec mongosh',
      content: `## L'essentiel

- **Modélisation** :
  - **Imbrication (*Embedding*)** : inclure les sous-données directement dans le document (ex. \`matieres: ["BD", "Web"]\`) pour lire en **une seule requête** sans jointure.
  - **Référencement** : stocker l’\`_id\` d’un autre document lorsque la relation est N:N ou que la taille du document risque de dépasser 16 Mo.
- **CRUD dans \`mongosh\`** :
  - **Create** : \`insertOne({ ... })\`, \`insertMany([ ... ])\`
  - **Read** : \`find(filtre, projection).sort({ ... }).limit(n).skip(m)\`, \`findOne(...)\`
  - **Update** : \`updateOne(filtre, { $set: {...}, $inc: {...}, $push: {...} })\`, \`updateMany(...)\`
  - **Delete** : \`deleteOne(filtre)\`, \`deleteMany(filtre)\`

## Structure arborescente d'un document MongoDB

:::diagram
type: tree
title: Document étudiant (Collection etudiants)
root "Document (_id: ObjectId)" [accent]
  child "nom: 'Alaoui' · prenom: 'Sara'" [teal]
  child "age: 20 · filiere: 'Informatique'" [teal]
  child "note: 15.5 · ville: 'Tétouan'" [green]
  child "matieres: ['BD', 'Web']" [amber]
:::

## Opérateurs essentiels MongoDB

\`\`\`mongodb
// Sélectionner la base et insérer un document
use ecole;
db.etudiants.insertOne({
  nom: "Alaoui",
  prenom: "Sara",
  age: 20,
  filiere: "Informatique",
  note: 15.5,
  ville: "Tétouan",
  matieres: ["BD", "Web"]
});

// Recherche avec filtres ($gte, $in), projection et tri décroissant
db.etudiants.find(
  { filiere: "Informatique", note: { $gte: 14 } },
  { _id: 0, nom: 1, prenom: 1, note: 1 }
).sort({ note: -1 }).limit(5);

// Mise à jour ($inc pour incrémenter, $push pour ajouter au tableau)
db.etudiants.updateOne(
  { nom: "Alaoui", prenom: "Sara" },
  { $inc: { note: 0.5 }, $push: { matieres: "NoSQL" } }
);
\`\`\`

:::exam À retenir pour l’examen
**Quand recommander un SGBD NoSQL ?** Lorsque les données sont **non structurées ou semi-structurées** (JSON évolutif, logs, catalogue hétérogène), que le **volume/débit** impose une **scalabilité horizontale** sur plusieurs serveurs, ou que le schéma évolue fréquemment sans nécessiter de transactions multi-tables strictes.
:::`,
      dataset: 'entreprise'
    }
  ]
});
