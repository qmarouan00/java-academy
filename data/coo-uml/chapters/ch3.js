window.UML_CHAPTERS = window.UML_CHAPTERS || [];
window.UML_CHAPTERS.push({
  id: 'ch3',
  number: 3,
  title: 'Diagramme de Classes & Diagramme d’Objets',
  duration: '3 h 00',
  tag: 'Modélisation Statique',
  description: 'Maîtriser le diagramme le plus important d’UML : classes, visibilités, attributs statiques/dérivés, associations, cardinalités UML vs Merise, navigabilité, qualification, classe-association, agrégation, composition, héritage, interfaces et diagrammes d’objets.',
  topics: [
    {
      id: 'ch3-classes-encapsulation',
      title: 'Classes, attributs, opérations et visibilité',
      modelId: 'ch3-classe-article',
      content: `## L’essentiel

- Le **diagramme de classes** décrit la **structure statique** du système : il spécifie **QUI** (quelles classes et relations) réalise les cas d’utilisation. C’est le **seul diagramme obligatoire** en modélisation OO.
- Une classe se représente par un rectangle en **3 compartiments** : **Nom** (commence par une majuscule), **Attributs** (état) et **Opérations / Méthodes** (comportement).
- Syntaxes normalisées :
  - Attribut : \`visibilité nomAttribut : Type [multiplicité] = valeurInit\`
  - Opération : \`visibilité nomOperation(param1 : Type1, …) : TypeRetour\`

## Les 4 niveaux de visibilité & types de membres

| Symbole | Visibilité | Accès autorisé | Équivalent Java |
|---|---|---|---|
| \`+\` | **Public** | Tout élément du système | \`public\` |
| \`#\` | **Protected** | La classe et ses sous-classes | \`protected\` |
| \`-\` | **Private** | Uniquement la classe elle-même | \`private\` |
| \`~\` | **Package** | Les classes du même package | *(défaut / package-private)* |

- **Attribut / Méthode de classe (\`static\`)** : valeur partagée par toutes les instances, **souligné** graphiquement.
- **Attribut dérivé** : calculé à partir d’autres attributs, préfixé par **\`/\`** (ex. \`/montantTTC : double\`).

:::diagram
type: class
title: Anatomie d'une classe UML, Article
class Article [accent]
  - code : String
  - prixHT : double
  - /prixTTC : double
  - tauxTVA : double = 0.20 {static}
  + getPrixHT() : double
  + appliquerRemise(taux : double) : void
  + getTauxTVA() : double {static}
:::

## Passerelle avec Java

Comparez directement ces 4 modificateurs d’accès et membres \`static\` avec [Java Avancé (Modificateurs d’accès](java.html#ch2-acces) et [Java Avancé) static et final](java.html#ch2-static-final).

:::source Support officiel · Chapitre 3 : Visibilité & Encapsulation (Diapo 18)
- assets/uml/cours/ch3-p18-visibilite.webp | Diapo 18 : Les 4 niveaux de visibilité UML (+, -, #, ~)
:::`,
      sampleUml: `type: class
title: Classe CompteBancaire (encapsulation + static + dérivé)
class CompteBancaire [accent]
  - numero : String
  - solde : double = 0.0
  - /decouvertRestant : double
  - nbComptes : int = 0 {static}
  + deposer(montant : double) : void
  + retirer(montant : double) : boolean
  + getNbComptes() : int {static}`
    },
    {
      id: 'ch3-associations-cardinalites',
      title: 'Associations, cardinalités (UML vs Merise), navigabilité et classe-association',
      modelId: 'ch3-assoc-classe',
      content: `## L’essentiel

- Une **association** (binaire, réflexive ou n-aire) relie des classes par un trait plein portant un nom (verbe + sens de lecture \`▸\`), des **rôles** et des **cardinalités (\`min..max\`)** : \`1\`, \`0..1\`, \`0..*\` (\`*\`), \`1..*\`, \`m..n\`.
- **Navigabilité** : bidirectionnelle par défaut ; une flèche ouverte (\`-->\`) restreint la traversée à un sens (équivalent à un attribut référence dans la classe source) ; une croix (\`x\`) interdit explicitement la navigation.
- **Qualification** : un attribut qualifiant placé dans un rectangle côté source restreint la cardinalité cible (ex. \`{Banque, numCompte} → 1 Personne\`).
- **Classe-association** : réifie une association qui porte ses propres attributs ou opérations (reliée par un trait pointillé, ex. \`Emploi(dateEmbauche, salaire)\` entre \`Societe\` et \`Personne\`).

## Exemple : Classe-association et navigabilité

:::diagram
type: class
title: Classe-association Emploi & navigabilité Commande -> Produit
class Societe [accent]
  - nom : String
class Personne
  - nom : String
class Emploi [green]
  + dateEmbauche : Date
  + salaire : float
class Commande [amber]
  - numero : int
class Produit
  - ref : String

Societe "*" -- "*" Personne : emploie
Emploi .. Societe : classe-assoc
Commande "1" --> "1..*" Produit : contient
:::

## Piège majeur : Cardinalités UML vs Merise (MCD)

:::piege Attention, Inversion UML vs Merise sur les associations binaires !
En **UML**, la cardinalité placée **près de la classe B** indique combien d’instances de **B** sont liées à **une** instance de **A** : c’est l’**inverse de Merise** pour les associations binaires :
- Phrase : *« Une personne travaille dans une seule entreprise ; une entreprise emploie 1 ou plusieurs personnes. »*
  - En **UML** : \`Personne  1..*  ────  1  Entreprise\`
  - En **Merise (MCD)** : \`Personne  1,1  ────  1,n  Entreprise\`
- Pour les associations **n-aires (n > 2)**, UML et Merise s’écrivent dans le **même sens** (la cardinalité près de C s’applique à un couple d’instances des autres classes).
:::

:::source Support officiel · Chapitre 3 : Cardinalités & Classes-associations (Diapos 27 & 34 + TD2)
- assets/uml/cours/ch3-p27-cardinalites.webp | Diapo 27 : Notations et lecture des cardinalités UML
- assets/uml/cours/ch3-p34-classe-assoc.webp | Diapo 34 : Modélisation et rôle d’une classe-association
- assets/uml/tds/td2-corr.webp | TD 2 Officiel (Corrigé) : Diagramme de classes UML
:::`,
      sampleUml: `type: class
title: Association, Navigabilité & Classe-association
class Entreprise [accent]
  - raisonSociale : String
class Employe
  - nom : String
class Contrat [green]
  - dateDebut : Date
  - salaire : double

Entreprise "1" -- "1..*" Employe : emploie
Contrat .. Entreprise : classe-association`
    },
    {
      id: 'ch3-agregation-heritage-interfaces',
      title: 'Agrégation, composition, héritage, classes abstraites et interfaces',
      modelId: 'ch3-relations-avancees',
      content: `## L’essentiel

- **Agrégation (\`o--\`, losange vide côté tout)** : relation asymétrique **tout / partie** où la destruction du tout **n’entraîne pas** celle des parties (ex. \`Equipe\` ◇── \`Personne\`).
- **Composition (\`*--\`, losange plein côté composite)** : agrégation forte où la destruction du composite **détruit** ses composants ; un composant appartient à **un seul** composite (cardinalité côté composite = \`1\` ou \`0..1\`, ex. \`Document\` ◆── \`Paragraphe\`).
- **Héritage (\`--|>\`, flèche à triangle creux vers la mère)** : généralisation / spécialisation. L’héritage multiple existe en UML et C++, mais **Java ne l’autorise pas pour les classes** (on utilise les interfaces).
- **Classe abstraite** : contient au moins une méthode abstraite (*nom en italique*), non instanciable (\`abstract\`).
- **Interface (\`«interface»\`)** : contrat purement abstrait réalisé (\`..|>\`, \`«realize»\`) par une ou plusieurs classes ; une classe qui dépend d’une interface utilise une **dépendance** (\`..>\`, \`«use»\`).

## Synthèse visuelle des relations UML

:::diagram
type: class
title: Agrégation, Composition, Héritage et Interface
interface Payable [green]
  + calculerMontant() : double
abstract Document [accent]
  - titre : String
  + exporter() : void {abstract}
class Facture
  - numero : String
  + exporter() : void
  + calculerMontant() : double
class LigneFacture [amber]
  - quantite : int
class Equipe
  - nom : String
class Membre
  - nom : String

Document <|-- Facture
Facture ..|> Payable : «realize»
Facture "1" *-- "1..*" LigneFacture : composition
Equipe "0..*" o-- "2..*" Membre : agrégation
:::

## Passerelle avec Java

Testez ces mêmes concepts en code exécutable dans [Java Avancé (Héritage](java.html#ch2-heritage) et [Java Avancé) Classes abstraites & Interfaces](java.html#ch2-abstrait-interfaces), ou cliquez sur l’onglet **Squelette Java** dans l’Atelier UML à droite pour générer automatiquement les classes Java depuis votre diagramme !

:::exam À retenir pour l’examen
- **Composition** : losange **plein** côté contenant + cycle de vie lié + multiplicité \`1\` (ou \`0..1\`) côté contenant.
- **Agrégation** : losange **vide** côté contenant + partage possible + survie indépendante des parties.
- **Dépendance (\`..>\`)** : lien faible unidirectionnel (ex. classe passée en paramètre d’une méthode).
:::

:::source Support officiel · Chapitre 3 : Composition, Héritage & Exemple DAB (Diapos 37, 38 & 47)
- assets/uml/cours/ch3-p37-composition.webp | Diapo 37 : Composition (losange plein) et cycle de vie lié
- assets/uml/cours/ch3-p38-heritage.webp | Diapo 38 : Généralisation / spécialisation (héritage UML)
- assets/uml/cours/ch3-p47-dab-exemple.webp | Diapo 47 : Exemple de synthèse : diagramme de classes d’un DAB
:::`,
      sampleUml: `type: class
title: Document, Paragraphe, Phrase & Interface Exportable
interface Exportable [green]
  + exporterPDF() : void
class Document [accent]
  - titre : String
  + exporterPDF() : void
class Paragraphe
  - ordre : int
class Phrase
  - texte : String
class PoliceCaracteres [muted]
  - famille : String

Document ..|> Exportable : «realize»
Document "1" *-- "0..*" Paragraphe
Paragraphe "1" *-- "0..*" Phrase
Document "1..*" -- "0..*" PoliceCaracteres : utilise`
    },
    {
      id: 'ch3-objets-demarche',
      title: 'Diagramme d’objets et démarche d’élaboration en 10 étapes',
      modelId: 'ch3-objet-auteur',
      content: `## L’essentiel

- *« Le diagramme de classes modélise des **règles** ; le diagramme d’objets modélise des **faits**. »*
- Un **diagramme d’objets** photographie des instances concrètes (\`nomObjet : NomClasse\`, **souligné**) avec les valeurs de leurs attributs et leurs **liens** (instances d’associations) à un instant précis.
- Règles graphiques strictes d’un diagramme d’objets :
  - Le compartiment des **méthodes** n’est pas affiché.
  - Les **cardinalités** et la **généralisation** ne sont jamais représentées.
  - Un diagramme d’objets sert à **illustrer** ou **vérifier la cohérence** d’un diagramme de classes (détecter une cardinalité violée, ex. une \`Commande\` liée à 2 \`Client\` alors que la cardinalité est \`1\`).

## Exemple : Diagramme d’objets cohérent (\`Auteur 1, 2..* Document\`)

:::diagram
type: object
title: Diagramme d'objets, Instance valide de Auteur / Document
object salah "salah : Auteur" [accent]
  nom = "Salah"
  age = 38
object v1 "rapportV1 : Document" [green]
  titre = "Brouillon"
  pages = 20
object v2 "rapportFinal : Document" [green]
  titre = "Final"
  pages = 18

salah -- v1 : rédige
salah -- v2 : rédige
:::

## Démarche d’élaboration d’un diagramme de classes (10 étapes du cours)

1. Souligner tous les noms du domaine dans l’énoncé pour recenser les classes candidates.
2. Filtrer (supprimer synonymes, termes vagues ou hors périmètre), identifier associations, attributs et opérations.
3. Factoriser par **généralisation / spécialisation** (héritage).
4. Qualifier les relations tout/partie en **agrégations** ou **compositions**.
5. Factoriser les contrats communs avec des **interfaces**.
6. Ajouter les **contraintes** (ex. \`{0 <= note <= 20}\`).
7. Structurer en **packages** si le modèle grandit.
8. Vérifier l’**atteignabilité** (peut-on naviguer de chaque classe aux données nécessaires ?).
9. Valider le modèle avec les utilisateurs métier.
10. **Itérer** (un bon diagramme converge rarement avant la 3e version).

:::source Support officiel · Chapitre 3 : Diagramme d’Objets & TP1-TP2 (Diapo 52 + TP1/TP2)
- assets/uml/cours/ch3-p52-objets.webp | Diapo 52 : Diagramme d’objets cohérent avec son diagramme de classes
- assets/uml/tds/tp1-tp2-corr.webp | TP 1 & TP 2 Officiels (Corrigé) : Modélisation statique UML
:::`,
      sampleUml: `type: object
title: Diagramme d'objets, Cohérence d'une commande
object c1 "salah : Client" [accent]
  nom = "Salah"
object cmd1 "cmd42 : Commande" [green]
  date = "2026-11-12"
  total = 450.0

c1 -- cmd1 : passe`
    }
  ]
});
