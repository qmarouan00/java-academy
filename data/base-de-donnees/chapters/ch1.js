window.BDD_CHAPTERS = window.BDD_CHAPTERS || [];
window.BDD_CHAPTERS.push({
  id: 'ch1',
  number: 1,
  title: 'Généralités sur les Systèmes d’Information',
  duration: '2 h 00',
  tag: 'Architecture & Big Data',
  description: 'Comprendre la définition et le rôle d’un Système d’Information (SI), le cycle de vie des données, les enjeux du Big Data (3V/5V) et la distinction entre Data Warehouse et Data Lake.',
  topics: [
    {
      id: 'ch1-si',
      title: 'Définition, ressources et rôle d’un Système d’Information',
      content: `## L'essentiel

- Un **Système d’Information (SI)** n’est pas un simple logiciel : c’est un **ensemble organisé de ressources humaines, matérielles et immatérielles** permettant de **collecter, stocker, traiter et diffuser** l’information au sein d’une organisation.
- Il relie le **système opérant** (production, logistique, vente) au **système de pilotage** (décision, stratégie) en fournissant une information fiable, pertinente et à jour.
- **Interopérabilité** : un SI moderne échange en continu avec des SI externes (banques, transporteurs, partenaires) via des **API sécurisées** (REST/HTTPS, JSON, authentification par jeton).

## Cycle de vie de l'information dans un SI

:::diagram
dir: LR
node col "Collecte" [accent]
  sub: Formulaires, capteurs, API
node sto "Stockage" [teal]
  sub: SGBDR, Data Lake, fichiers
node trt "Traitement" [amber]
  sub: Calculs, agrégations, IA
node dif "Diffusion" [green]
  sub: Tableaux de bord, alertes

col -> sto : Validation
sto -> trt : Requêtes / ETL
trt -> dif : Restitution
:::

## Les trois catégories de ressources du SI

| Catégorie | Exemples concrets (e-commerce / Google Maps) |
|---|---|
| **Humaines** | Développeurs, administrateurs BDD (DBA), analystes, utilisateurs finaux, livreurs |
| **Matérielles** | Serveurs de bases de données, postes clients, smartphones, capteurs GPS, réseaux |
| **Immatérielles** | Logiciels, bases de données, algorithmes de recommandation, procédures métiers |

:::exam À retenir pour l’examen
- Toujours citer les **3 types de ressources** (humaines, matérielles, immatérielles) et les **4 fonctions fondamentales** (collecter, stocker, traiter, diffuser).
- Un SI doit respecter 4 contraintes majeures : **fiabilité**, **sécurité / confidentialité**, **disponibilité** et **évolutivité (scalabilité)**.
:::

:::source Support officiel · Chapitre 1 : Systèmes d’Information (Diapos 8 & 12)
- assets/bdd/cours/ch1-p08-si.webp | Diapo 8 : Définition d’un SI et exemple concret Google Maps
- assets/bdd/cours/ch1-p12-api.webp | Diapo 12 : Interopérabilité entre SI et rôle des API
- assets/bdd/tds/td1-enonce.webp | TD 1 Officiel : Analyse d’un SI & architectures de données
:::`,
      dataset: 'entreprise'
    },
    {
      id: 'ch1-bigdata',
      title: 'Data Management, Big Data et usages analytiques',
      content: `## L'essentiel

- Le **Data Management** regroupe les pratiques de gouvernance, qualité, sécurité et stockage des données de l’entreprise.
- Le **Big Data** répond à l’explosion des données caractérisée par les **3V** (souvent étendus à 5V) :
  - **Volume** : téraoctets à pétaoctets de données.
  - **Vélocité** : flux générés et analysés en temps réel (capteurs IoT, clics, transactions).
  - **Variété** : données **structurées** (tables SQL), **semi-structurées** (JSON, XML, logs) et **non structurées** (images, vidéos, PDF, audio).
- Quatre grands usages analytiques : **Reporting d’organisation**, **Analyse en temps réel**, **Data Discovery (exploration)** et **Analyse prédictive (IA / Machine Learning)**.

## Typologie des données et usages

| Niveau d'analyse | Question adressée | Exemple concret |
|---|---|---|
| **Reporting (Descriptif)** | Que s’est-il passé ? | Chiffre d’affaires mensuel par région |
| **Temps réel (Streaming)** | Que se passe-t-il maintenant ? | Détection de fraude bancaire à la seconde |
| **Data Discovery** | Pourquoi cela s’est-il produit ? | Exploration visuelle des causes de rupture de stock |
| **Analyse prédictive** | Que va-t-il se passer ? | Diagnostic médical sur radiographies par IA |

:::source Support officiel · Chapitre 1 : Big Data & 5V (Diapo 37)
- assets/bdd/cours/ch1-p37-5v-bigdata.webp | Diapo 37 : Les 5 V du Big Data (Volume, Vélocité, Variété, Véracité, Valeur)
:::`,
      dataset: 'entreprise'
    },
    {
      id: 'ch1-dw-dl',
      title: 'Data Warehouse vs Data Lake',
      content: `## L'essentiel

- **Data Warehouse (Entrepôt de données)** : stocke des données **structurées, nettoyées et historisées** selon un schéma défini **avant** l’écriture (**Schema-on-Write**), idéal pour le **reporting BI** et les requêtes SQL décisionnelles.
- **Data Lake (Lac de données)** : stocke des données **brutes** de tous types (structurées, semi-structurées, non structurées) dans leur format natif, avec un schéma appliqué **à la lecture** (**Schema-on-Read**), idéal pour la **Data Science** et l’IA.

## Architecture décisionnelle comparée

:::diagram
dir: LR
node src "Sources hétérogènes" [slate]
  sub: SQL · JSON · Images · Logs
node etl "Pipeline ETL" [amber]
  sub: Nettoyage & structuration
node dw "Data Warehouse" [accent]
  sub: Schema-on-Write · BI / SQL
node dl "Data Lake" [green]
  sub: Schema-on-Read · Brut · IA / ML

src -> etl : Structurées
etl -> dw : Chargement
src -> dl : Ingestion brute
:::

## Tableau comparatif (question fréquente d’examen)

| Critère | Data Warehouse | Data Lake |
|---|---|---|
| **Données acceptées** | Structurées et transformées | Brutes : structurées, semi-structurées, non structurées |
| **Schéma** | **Schema-on-Write** (figé à l’écriture) | **Schema-on-Read** (défini à l’usage) |
| **Processus** | **ETL** (Extract, Transform, Load) | **ELT** (Extract, Load, Transform) |
| **Coût & Agilité** | Plus coûteux, moins souple, très rapide en BI | Stockage peu coûteux, très flexible |
| **Utilisateurs cibles** | Analystes métier, décideurs (BI, KPI) | Data Scientists, ingénieurs IA / Big Data |

:::piege Piège classique d’examen
Ne pas confondre **base opérationnelle (OLTP)** et **Data Warehouse (OLAP)** : la base opérationnelle gère les transactions courantes (commandes, virements) tandis que le Data Warehouse agrège l’historique pour l’aide à la décision sans ralentir la production.
:::

:::source Support officiel · Chapitre 1 : Data Warehouse vs Data Lake (Diapos 40 & 42)
- assets/bdd/cours/ch1-p40-dw-vs-dl.webp | Diapo 40 : Tableau comparatif Data Lake vs Data Warehouse
- assets/bdd/cours/ch1-p42-lakehouse.webp | Diapo 42 : La tendance moderne : le Data Lakehouse
:::`,
      dataset: 'entreprise'
    }
  ]
});
