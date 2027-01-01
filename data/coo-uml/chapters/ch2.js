window.UML_CHAPTERS = window.UML_CHAPTERS || [];
window.UML_CHAPTERS.push({
  id: 'ch2',
  number: 2,
  title: 'Diagramme de Cas d’Utilisation & Diagramme de Package',
  duration: '2 h 30',
  tag: 'Besoins & Architecture',
  description: 'Modéliser les besoins fonctionnels (acteurs, cas d’utilisation, relations «include», «extend» et généralisation, descriptions textuelles) et structurer un système complexe en packages («import», «access», «merge»).',
  topics: [
    {
      id: 'ch2-cas-utilisation',
      title: 'Acteurs, cas d’utilisation et relations UML',
      modelId: 'ch2-dab-uc',
      content: `## L’essentiel

- Le **diagramme de Cas d’Utilisation (CU)** constitue la première étape de l’analyse UML : il capture les besoins fonctionnels (**QUOI**) du point de vue des utilisateurs (**QUI**) sans entrer dans l’implémentation technique.
- Il repose sur **3 éléments** : le **système** (cadre frontière), les **acteurs** (entités externes : humain en *stickman*, ou matériel / système externe en classeur \`«actor»\`) et les **cas d’utilisation** (ovales nommés par un *verbe à l’infinitif + complément*).
- **Acteur principal (\`«primary»\`)** : a l’initiative et bénéficie directement du service (au plus un acteur principal par CU). **Acteur secondaire (\`«secondary»\`)** : sollicité en appui (souvent un SI externe, une banque, un opérateur intermédiaire).

## Exemple : Borne bancaire (GAB)

:::diagram
type: usecase
title: Diagramme de cas d'utilisation, Vente en ligne
system "Système de vente en ligne"
actor Client [primary]
actor ClientFidele "Client fidèle" [primary]
actor Banque [secondary, system]
uc cmd "Passer commande"
uc auth "S'authentifier" [accent]
uc pay "Payer"
uc cb "Paiement CB"
uc vir "Virement"
uc promo "Appliquer remise" [green]

ClientFidele --|> Client
Client -- cmd : «primary»
cmd -- Banque : «secondary»
cmd ..> auth : «include»
cmd ..> pay : «include»
promo ..> cmd : «extend»
cb --|> pay
vir --|> pay
:::

## Les 3 relations entre Cas d’Utilisation (et Acteurs)

| Relation | Notation | Sens de la flèche | Sémantique exacte |
|---|---|---|---|
| **Inclusion** | \`«include»\` | \`A ..> B\` (base → inclus) | **Obligatoire** : exécuter A inclut systématiquement B (factorisation d’un comportement commun). |
| **Extension** | \`«extend»\` | \`B ..> A\` (extension → base) | **Optionnelle / conditionnelle** : B enrichit A sous condition (ex. *si demandé*, *si non payé*). |
| **Généralisation (CU)** | \`B --|> A\` | Spécialisé → Général | B est un cas particulier de A (ex. *Virement* et *Paiement CB* spécialisent *Paiement*). |
| **Généralisation (Acteur)** | \`A1 --|> A2\` | Spécialisé → Général | **Seule relation possible entre acteurs** : A1 hérite de tous les CU de A2 (ex. *Client fidèle* hérite de *Client*). |

:::piege Piège d’examen, Sens des flèches «include» vs «extend»
- **\`«include»\`** pointe **DU cas de base VERS le cas inclus** : \`Retirer produits ..> Saisir code client : «include»\`.
- **\`«extend»\`** pointe **DU cas d’extension VERS le cas de base** : \`Procéder au paiement ..> Retirer produits : «extend»\`.
Inverser la flèche d’un \`«extend»\` est l’erreur la plus fréquente en TD et à l’examen !
:::

:::source Support officiel · Chapitre 2 : Diagramme de Cas d’Utilisation (Diapos 12, 19 & 20 + TD1)
- assets/uml/cours/ch2-p12-cu-exemple.webp | Diapo 12 : Exemple simplifié d’un diagramme de cas d’utilisation
- assets/uml/cours/ch2-p19-include.webp | Diapo 19 : Relation d’inclusion «include» entre cas d’utilisation
- assets/uml/cours/ch2-p20-extend.webp | Diapo 20 : Relation d’extension «extend» et sens de la flèche
- assets/uml/tds/td1-corr.webp | TD 1 Officiel (Corrigé) : Cas d’utilisation & acteurs
:::`,
      sampleUml: `type: usecase
title: Guichet Automatique Bancaire (GAB)
system "Guichet Automatique Bancaire"
actor Client [primary]
actor ClientBanque "Client de la banque A" [primary]
actor SI "SI Banque" [secondary, system]
uc retirer "Retirer de l'argent"
uc consulter "Consulter solde"
uc auth "S'authentifier" [accent]
uc ticket "Imprimer ticket" [green]

ClientBanque --|> Client
Client -- retirer : «primary»
ClientBanque -- consulter
retirer -- SI : «secondary»
retirer ..> auth : «include»
consulter ..> auth : «include»
ticket ..> retirer : «extend»`
    },
    {
      id: 'ch2-description-textuelle',
      title: 'Modélisation des besoins et description textuelle des CU',
      modelId: 'ch2-uc-fiche',
      content: `## L’essentiel

- Un nom dans un ovale ne suffit jamais pour spécifier le dialogue acteur ↔ système : chaque CU important s’accompagne d’une **description textuelle** (non normalisée par UML mais structurée en 3 volets standard).
- Les **5 étapes** de la modélisation fonctionnelle :
  1. Identifier les acteurs (rôles externes aux frontières du système).
  2. Identifier les CU du point de vue de chaque acteur (rester au niveau des grandes fonctions).
  3. Réaliser le diagramme de CU.
  4. Rédiger la description textuelle (scénarios).
  5. Structurer les CU (relations + packages).

## Structure en 3 parties d’une fiche de Cas d’Utilisation

| Section | Contenu attendu |
|---|---|
| **I. Identification** | Titre (verbe à l’infinitif), résumé / objectif, acteur principal, acteurs secondaires, date, responsable, version. |
| **II. Scénarios** | **Préconditions** · **Scénario nominal (SN)** (déroulement normal numéroté) · **Scénarios alternatifs (SA)** (variantes avec point de branchement et reprise) · **Scénarios d’exception / erreur (SE)** (échec et fin du CU) · **Postconditions** (état du système après exécution). |
| **III. Exigences non fonctionnelles** *(optionnelle)* | Sécurité (masquage code, chiffrement MDP), ergonomie, performance, utilisabilité, fiabilité, portabilité, scalabilité. |

## Exemple type : « Retirer de l’argent » (DAB)

- **Scénario nominal (SN)** : (1) Introduire carte → (2) Vérifier carte bancaire → (3) Demander code → (4) Saisir code → (5) Vérifier code → (6) Demander montant → (7) Saisir montant → (8) Vérifier plafond hebdomadaire → (9–10) Restituer carte → (11–14) Proposer ticket et délivrer billets.
- **Scénario alternatif SA1** *(au point 5)* : code erroné 1re/2e fois → message d’erreur → reprise au point 3.
- **Scénario d’exception SE1** *(au point 2)* : carte non valide → restitution et **fin du CU**.
- **Scénario d’exception SE2** *(au point 5)* : 3e erreur de code → confiscation carte et **fin du CU**.

:::exam À retenir pour l’examen
Dans une fiche textuelle, chaque **SA** ou **SE** doit explicitement citer son **numéro d’étape de départ dans le SN** (ex. *« SE2 commence au point 5 du SN »*) et indiquer soit le **point de reprise** (SA), soit la **fin du CU** (SE).
:::

:::source Support officiel · Chapitre 2 : Fiche de description textuelle (Diapo 31)
- assets/uml/cours/ch2-p31-fiche-cu.webp | Diapo 31 : Structure de la description textuelle et scénarios d’un CU
:::`,
      sampleUml: `type: usecase
title: Retrait d'argent, Acteurs & CU
system "Distributeur Automatique (DAB)"
actor Client "Porteur de carte" [primary]
actor Banque "SI Banque" [secondary, system]
uc retirer "Retirer de l'argent" [accent]
uc verifier "Vérifier carte & code"
uc ticket "Délivrer ticket" [green]

Client -- retirer : «primary»
retirer -- Banque : «secondary»
retirer ..> verifier : «include»
ticket ..> retirer : «extend»`
    },
    {
      id: 'ch2-packages',
      title: 'Diagramme de Packages et dépendances modulaires',
      modelId: 'ch2-packages',
      content: `## L’essentiel

- Un **package (paquetage)** regroupe des éléments UML de tout type (classes, cas d’utilisation, diagrammes, sous-packages) pour décomposer un système volumineux en modules lisibles.
- Graphiquement, un package est un **dossier à onglet**. On référence un élément interne avec l’opérateur **\`::\`** (ex. \`A::E::Y\`).
- **Visibilité interne** : \`+\` public (accessible de l’extérieur, **par défaut**) ou \`-\` privé (masqué hors du package).

## Exemple : Système de vente en ligne découpé en packages

:::diagram
type: package
title: Dépendances entre packages, Vente en ligne
pkg web "Vente en ligne" [accent]
  + Catalogue
  + Panier
pkg achats "Gestion des Achats"
  + PasserCommande
  - CalculTotal
pkg stock "Gestion de Stock" [green]
  + Produit
  + Mouvement
pkg auth "Authentification" [amber]
  + Session
  - HashMDP

web ..> achats : «import»
achats ..> stock : «access»
achats ..> auth : «access»
stock ..> auth : «access»
:::

## Les 3 dépendances entre packages

| Dépendance | Stéréotype | Visibilité des éléments importés dans B | Transitivité si C importe B ? |
|---|---|---|---|
| **Importation** | \`«import»\` (\`B ..> A\`) | **Public** dans B (accès direct sans préfixe \`A::\`) | **Oui** : transmis à C. |
| **Accès** | \`«access»\` (\`B ..> A\`) | **Privé** dans B | **Non** : non transmis à C. |
| **Fusion** | \`«merge»\` (\`B ..> A\`) | Le contenu de A est fusionné dans B (A reste intact, B intègre les deux) | Selon la visibilité fusionnée. |

## Passerelle avec Java

En Java, le regroupement par \`package\` et la visibilité par défaut (*package-private*) appliquent directement cette logique d’encapsulation modulaire : voir [Java Avancé, Packages](java.html#ch2-packages).

:::exam À retenir pour l’examen
Savoir distinguer clairement **\`«import»\`** (transitif, éléments importés en visibilité **publique**) et **\`«access»\`** (non transitif, éléments accédés en visibilité **privée**).
:::

:::source Support officiel · Chapitre 2 : Diagramme de Packages (Diapos 44 & 48)
- assets/uml/cours/ch2-p44-package-import.webp | Diapo 44 : Dépendance «import» entre paquetages UML
- assets/uml/cours/ch2-p48-package-exemple.webp | Diapo 48 : Exemple complet de diagramme de packages (vente en ligne)
:::`,
      sampleUml: `type: package
title: Dépendances «import», «access» et «merge»
pkg C "Package C"
  + Controleur
pkg B "Package B" [accent]
  + ServiceMetier
  - CacheLocal
pkg A "Package A" [green]
  + ModelePublic
  - UtilitairePrive

C ..> B : «import»
B ..> A : «access»`
    }
  ]
});
