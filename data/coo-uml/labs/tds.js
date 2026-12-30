window.UML_TDS = [
  {
    id: 'td1',
    number: 1,
    chapterId: 'ch2',
    official: true,
    title: 'TD 1 : Diagramme de Cas d’Utilisation',
    summary: 'Série n° 1 officielle (M353, 2IDL-S5) : Borne automatique de magasin, réservation de salles et matériel universitaire, et étude de cas complète d’une bibliothèque universitaire (acteurs, fiche textuelle et diagramme étendu).',
    exercises: [
      {
        id: 'td1-ex1',
        title: 'Exercice 1 : Borne automatique de magasin (Drive)',
        modelId: 'td1-ex1-borne',
        statement: `Une entreprise commerciale offre des courses à distance (en ligne) via son site Web. Pour récupérer les marchandises, l’entreprise propose de venir au magasin pour les retirer au drive. Deux options sont proposées sur l’écran de la borne automatique du magasin : la **« commande sur place »** ou le **« retrait de produits »**.

Pour retirer les produits, il faut **obligatoirement** saisir le code client. Lors du retrait des produits, le client **peut** procéder au paiement si ce dernier n’est pas encore fait via le site.

**Travail à faire :** Modéliser les fonctionnalités offertes par la borne automatique du magasin à l’aide d’un diagramme de cas d’utilisation.`,
        correction: `**Correction officielle (PDF du module)**

- **Acteur :** \`Client\` (utilise la borne automatique pour commander ou retirer ses produits).
- **Cas d’utilisation :** \`Commander sur place\`, \`Retirer produits\`, \`Saisir code client\`, \`Procéder au paiement\`.
- **Relations :**
  - \`Retirer produits\` ..> \`Saisir code client\` (**\`«include»\`**) : la saisie du code est **obligatoire**.
  - \`Procéder au paiement\` ..> \`Retirer produits\` (**\`«extend»\`**) : le paiement est **conditionnel** (uniquement si non encore payé en ligne).

:::diagram
type: usecase
title: Correction officielle — TD1 Exercice 1 (Borne magasin)
system "Application de la borne automatique du magasin"
actor Client [primary]
uc cmd "Commander sur place"
uc retirer "Retirer produits" [accent]
uc code "Saisir code client"
uc payer "Procéder au paiement" [green]

Client -- cmd
Client -- retirer
retirer ..> code : «include»
payer ..> retirer : «extend»
:::`
      },
      {
        id: 'td1-ex2',
        title: 'Exercice 2 : Réservation de salles et de matériel pédagogique',
        modelId: 'td1-ex2-salles',
        statement: `On désire modéliser un système informatique simplifié qui permet de gérer la réservation des salles de cours et du matériel pédagogique (ordinateurs et/ou vidéoprojecteurs) dans un établissement universitaire.

- La réservation des salles de cours et/ou du matériel pédagogique ne peut être effectuée que par les **enseignants** (à condition que la salle ou le matériel soit **disponible**).
- Le planning des salles peut être consulté par les **enseignants** et le **directeur pédagogique**.
- Seuls les enseignants peuvent consulter le récapitulatif horaire (calculé à partir du planning des salles).
- Chaque filière dispose d’un **responsable**, qui est un enseignant : il est le seul à pouvoir éditer le récapitulatif horaire pour l’ensemble de la filière.

**Questions :**
1. Déterminer les acteurs primaires et secondaires, ainsi que les relations de généralisation/spécialisation entre acteurs.
2. Déterminer les cas d’utilisation et leurs relations.
3. Réaliser le diagramme de cas d’utilisation modélisant le système.`,
        correction: `**Correction officielle (PDF du module)**

1. **Acteurs :**
   - **Primaires :** \`Enseignant\`, \`Responsable filière\` (généralisation : \`Responsable filière --|> Enseignant\`).
   - **Secondaire :** \`Directeur pédagogique\` (sur \`Consulter planning salles\`).
2. **Cas d’utilisation et relations :**
   - \`Réserver ressources\` ..> \`Vérifier disponibilité\` (**\`«include»\`** obligatoire).
   - **Généralisation de CU :** \`Réserver salle\` et \`Réserver matériel\` spécialisent \`Réserver ressources\` ; \`Ordinateur\` et \`Projecteur\` spécialisent \`Réserver matériel\`.
   - \`Consulter planning salles\`, \`Consulter récap horaire\` (Enseignant) et \`Éditer récap hor. filière\` (Responsable filière uniquement).

:::diagram
type: usecase
title: Correction officielle — TD1 Exercice 2 (Réservation salles)
system "Système de réservation"
actor Enseignant [primary]
actor Resp "Responsable filière" [primary]
actor Directeur [secondary]
uc planning "Consulter planning salles"
uc recap "Consulter récap horaire"
uc reserver "Réserver ressources" [accent]
uc dispo "Vérifier disponibilité"
uc salle "Réserver salle"
uc mat "Réserver matériel"
uc editer "Éditer récap hor. filière" [green]

Resp --|> Enseignant
Enseignant -- planning : «primary»
planning -- Directeur : «secondary»
Enseignant -- recap
Enseignant -- reserver
Resp -- editer
reserver ..> dispo : «include»
salle --|> reserver
mat --|> reserver
:::`
      },
      {
        id: 'td1-ex3',
        title: 'Exercice 3 : Étude de cas — Bibliothèque universitaire',
        modelId: 'td1-ex3-biblio',
        statement: `On désire doter une bibliothèque universitaire d’un système informatique :
- Le **bibliothécaire** classifie les livres (attribution d’un code de rangement) avant de les enregistrer.
- Un **étudiant** peut consulter la liste des index d’un livre. Pour emprunter un livre, l’étudiant consulte sur place la bibliothécaire avec sa carte ; le système vérifie que le plafond d’emprunts n’est pas dépassé et qu’aucune date de retour n’est dépassée, puis enregistre l’emprunt.
- Pour certains romans, le prêt n’est pas gratuit : il faut **louer le roman** (même principe que l’emprunt avec paiement de frais).
- Pour retourner un document, l’étudiant se présente avec les documents et sa carte.
- Le système n’est accessible que par **authentification** (email institutionnel + mot de passe).

**Questions :**
1. Identifier les cas d’utilisation et les acteurs primaires/secondaires.
2. Donner la description textuelle du CU *« Emprunter livre »*.
3. Étendre le diagramme avec : un **bibliothécaire stagiaire** (droit uniquement de classer les livres) et l’emprunt **sur place** ou **par correspondance**.`,
        correction: `**Correction officielle (PDF du module)**

1. **Acteurs & CU :** \`Classifier document\` (Bibliothécaire), \`Consulter index\` (Étudiant), \`Emprunter document\` / \`Louer roman\` / \`Retourner document\` (Principal : Étudiant · Secondaire : Bibliothécaire), \`S’authentifier\` (inclus dans tous les CU).
2. **Fiche textuelle « Emprunter livre » :**
   - **Préconditions :** étudiant avec carte non bloquée, nb emprunts <= 5, livre empruntable.
   - **SN (11 étapes) :** connexion → saisie/vérification login+MDP → consultation → présentation avec carte → vérification plafond et retards → enregistrement emprunt + date retour → remise du livre.
   - **SA1 :** étudiant sans carte → recherche manuelle par nom / n° d’inscription.
   - **SE1 / SE2 :** login invalide (étape 2) ou nb emprunts > 5 (étape 6) → refus et fin du CU.
   - **Postconditions :** statut du livre = emprunté, compteur + 1, date de retour fixée.
   - **Exigences non fonctionnelles :** sécurité (MDP chiffrés), utilisabilité, ergonomie, performance.
3. **Diagramme étendu :** \`Stagiaire\` et \`Permanent\` spécialisent \`Bibliothécaire\` (ou \`Stagiaire\` classifie seul et \`Permanent --|> Stagiaire\`) ; \`Emprunter sur place\` et \`Emprunter par correspondance\` spécialisent \`Emprunter document\` ; \`Louer roman\` ..> \`Emprunter document\` (\`«extend»\`).

:::diagram
type: usecase
title: Correction officielle — TD1 Exercice 3 (Bibliothèque)
system "Système de gestion de la bibliothèque"
actor Biblio "Bibliothécaire" [primary]
actor Stag "Stagiaire" [primary]
actor Perm "Permanent" [primary]
actor Etudiant "Étudiant" [secondary]
uc classer "Classifier documents"
uc retourner "Retourner document"
uc emprunter "Emprunter document" [accent]
uc consulter "Consulter index"
uc auth "S'authentifier" [amber]
uc surplace "Emprunter sur place"
uc corresp "Emprunter par correspondance"
uc louer "Louer roman" [green]

Stag --|> Biblio
Perm --|> Biblio
Biblio -- classer
Biblio -- retourner : «secondary»
Biblio -- emprunter : «secondary»
Etudiant -- consulter
Etudiant -- retourner : «primary»
Etudiant -- emprunter : «primary»
classer ..> auth : «include»
retourner ..> auth : «include»
emprunter ..> auth : «include»
consulter ..> auth : «include»
surplace --|> emprunter
corresp --|> emprunter
louer ..> emprunter : «extend»
:::`
      }
    ]
  },
  {
    id: 'td2',
    number: 2,
    chapterId: 'ch3',
    official: true,
    title: 'TD 2 : Diagramme de Classes',
    summary: 'Série n° 2 officielle (M353, 2IDL-S5) : Conception de classe avec contraintes (Bouteille), composants graphiques IHM, transport scolaire et gestion des cours d’une université.',
    exercises: [
      {
        id: 'td2-ex1',
        title: 'Exercice 1 : Conception de classes — Bouteille & Bouteilles d’eau',
        modelId: 'td2-ex1-bouteille',
        statement: `On désire représenter sous forme d’une classe un ensemble de **bouteilles** fabriquées par une usine. L’encombrement est décrit par la hauteur et le rectangle englobant (\`largeur\`, \`longueur\`). Toute nouvelle bouteille est pleine et fermée. Un utilisateur peut l’ouvrir, la vider ou la remplir d’une certaine quantité, connaître le volume de liquide et la fermer.

1. Modéliser la classe \`Bouteille\` (attributs, contraintes d’état cohérent et méthodes avec paramètres).
2. Distinguer deux sous-types : **\`BouteilleEauMinerale\`** (concentrations en \`calcium\`, \`magnesium\`, \`sodium\`) et **\`BouteilleEauSource\`** (\`nomSource\`, \`dateDernierCont\`, \`pH\`).`,
        correction: `**Correction officielle (PDF du module)**

- **Contraintes d’intégrité sur \`Bouteille\` :** \`hauteur >= 0\`, \`largeur >= 0\`, \`longueur >= 0\`, \`volumeMax >= volume >= 0\` (et \`volumeMax > 0\`).
- **Héritage :** \`BouteilleEauMinerale\` et \`BouteilleEauSource\` héritent de \`Bouteille\`.

:::diagram
type: class
title: Correction officielle — TD2 Exercice 1 (Bouteille)
class Bouteille [accent]
  - hauteur : float
  - largeur : float
  - longueur : float
  - volumeMax : float
  - volume : float
  - ouverte : boolean = false
  + estOuverte() : boolean
  + ajouterLiquide(quantite : float) : void
  + retirerLiquide(quantite : float) : void
  + ouvrirBouteille() : void
  + fermerBouteille() : void
  + getVolume() : float
  + getEncombrement() : float
class BouteilleEauMinerale [green]
  - calcium : float
  - magnesium : float
  - sodium : float
class BouteilleEauSource [green]
  - nomSource : String
  - dateDernierCont : Date
  - pH : double
note Contraintes "Contraintes OCL"
  hauteur >= 0, largeur >= 0, longueur >= 0
  volumeMax >= volume >= 0

Bouteille <|-- BouteilleEauMinerale
Bouteille <|-- BouteilleEauSource
Contraintes .. Bouteille
:::`
      },
      {
        id: 'td2-ex2',
        title: 'Exercice 2 : Relations entre classes — Composants graphiques IHM',
        modelId: 'td2-ex2-ihm',
        statement: `Un logiciel de développement permet de créer les composantes graphiques d’une application : boutons de validation, boutons d’annulation, champs de saisie, labels et fenêtres.
Une **fenêtre** est un ensemble de composantes graphiques. Elle dispose d’une **barre de menus**. Chaque **menu** est un ensemble d’**items**, qui sont également accessibles via le menu contextuel.

**Travail à faire :** Proposer le diagramme de classes modélisant ce problème en précisant les cardinalités.`,
        correction: `**Correction officielle (PDF du module)**

- **Hiérarchie (pattern Composite naturel) :** \`Bouton\`, \`ChampEdit\`, \`Label\` et \`Fenetre\` héritent de \`ComposantGraphique\` ; \`BoutonVal\` et \`BoutonAnn\` héritent de \`Bouton\`.
- **Agrégations / associations :** \`Fenetre\` (\`0..1\`) agrège \`0..*\` \`ComposantGraphique\` ; \`Fenetre\` dispose d’une \`BarreMenu\` (\`1\`) qui agrège \`1..*\` \`Menu\` qui agrègent \`1..*\` \`ItemMenu\`.

:::diagram
type: class
title: Correction officielle — TD2 Exercice 2 (Composants IHM)
class ComposantGraphique [accent]
class Bouton
class BoutonVal
class BoutonAnn
class ChampEdit
class Label
class Fenetre [green]
class BarreMenu
class Menu
class ItemMenu

ComposantGraphique <|-- Bouton
ComposantGraphique <|-- ChampEdit
ComposantGraphique <|-- Label
ComposantGraphique <|-- Fenetre
Bouton <|-- BoutonVal
Bouton <|-- BoutonAnn
Fenetre "0..1" o-- "0..*" ComposantGraphique
Fenetre "0..1" -- "1" BarreMenu : dispose
BarreMenu "1" o-- "1..*" Menu
Menu "0..*" o-- "1..*" ItemMenu
:::`
      },
      {
        id: 'td2-ex3',
        title: 'Exercice 3 : Transport scolaire (Bus, Conducteur, Élève)',
        modelId: 'td2-ex3-bus',
        statement: `Modéliser une application de gestion des **bus** de transport scolaire et des **conducteurs** d’un groupe scolaire.
- Un **élève** (\`nom\`, \`niveau\`, \`age\`) fait partie d’une **classe** (\`niveau\`, \`num\`, \`nbEleves\`).
- Un **conducteur** est décrit par \`nom\`, \`age\`, \`numPermis\`.
- Un **bus** (\`numMatricule\`, \`dateMiseEnService\`, \`poidsTotal\`, \`nbAnneesService\`) est composé d’une **carrosserie** (\`couleur\`, \`poids\`), de **6 roues** (\`diametre\`, \`pression\`), de plusieurs **sièges** (\`hauteur\`, \`couleur\`) et de plusieurs **vitres** (\`epaisseur\`, \`poids\`).`,
        correction: `**Correction officielle (PDF du module)**

- Factorisation par héritage : \`Personne\` (\`nom\`, \`age\`) généralise \`Conducteur\` et \`Eleve\`.
- \`Bus\` agrège / compose \`Carrosserie\` (\`1\`), \`Vitre\` (\`1..*\`), \`Roue\` (\`6\` ou \`4..6\`), \`Siege\` (\`1..*\`).
- \`Conducteur\` (\`1..*\`) conduit \`Bus\` (\`1..*\`) ; \`Classe\` (\`1\`) agrège \`Eleve\` (\`1..*\`).

:::diagram
type: class
title: Correction officielle — TD2 Exercice 3 (Bus scolaire)
class Personne [accent]
  - nom : String
  - age : int
class Conducteur
  - numPermis : int
class Eleve
  - niveau : String
class Classe
  - niveau : String
  - numero : int
  - nbrEleves : int
class Bus [green]
  - numMatricule : String
  - dateMiseEnService : Date
  - nbAnneesService : int
  - poidsTotal : float
class Carrosserie
  - couleur : String
  - poids : float
class Roue
  - diametre : float
  - pression : float
class Siege
  - couleur : String
  - hauteur : float
class Vitre
  - epaisseur : float
  - poids : float

Personne <|-- Conducteur
Personne <|-- Eleve
Classe "1" o-- "1..*" Eleve
Conducteur "1..*" -- "1..*" Bus : conduire
Bus "1" *-- "1" Carrosserie
Bus "1" *-- "6" Roue
Bus "1" *-- "1..*" Siege
Bus "1" *-- "1..*" Vitre
:::`
      },
      {
        id: 'td2-ex4',
        title: 'Exercice 4 : Gestion des cours d’une université',
        modelId: 'td2-ex4-universite',
        statement: `Une université gère des cours dans plusieurs **établissements** (\`siteWeb\`), organisés en **départements** regroupant les **enseignants** (dont un élu **chef de département**).
- Un **enseignant** (\`nom\`, \`prenom\`, \`email\`, \`dateRecrut\`, \`echelle\`) n’assure qu’un seul **module**.
- Les **étudiants** (\`nom\`, \`prenom\`, \`email\`, \`anneeInscription\`) s’inscrivent dans **maximum 6 modules** et reçoivent une **note** par module.
- Un **module** (\`codeModule\`) peut être assuré par plusieurs enseignants mais a toujours lieu dans le même **amphi** (\`capacite\`).
- Opérations : moyenne par module, moyenne par département, moyenne générale d’un étudiant, modules sans note, impression de la fiche d’informations d’un enseignant ou d’un étudiant.`,
        correction: `**Correction officielle (PDF du module)**

- Factorisation par classe abstraite \`Personne\` (\`nom\`, \`prenom\`, \`email\`, \`+afficherFicheInfo()\`) généralisant \`Enseignant\` et \`Etudiant\`.
- \`Etablissement\` (\`1..1\`) constitué de \`Departement\` (\`1..*\`) ; \`Departement\` (\`1..1\`) regroupe \`Enseignant\` (\`1..*\`) + association \`être chef de\` (\`0..1\` ↔ \`1..1\`).
- \`Enseignant\` (\`1..*\`) enseigne \`Module\` (\`1..1\`) ; \`Amphi\` (\`1..1\`) déroule \`Module\` (\`0..*\`).
- \`Etudiant\` (\`0..*\`) inscrit à \`Module\` (\`1..6\`) avec **classe-association \`Note\`**.

:::diagram
type: class
title: Correction officielle — TD2 Exercice 4 (Université)
abstract Personne [accent]
  - nom : String
  - prenom : String
  - email : String
  + afficherFicheInfo() : void {abstract}
class Etablissement
  + siteWeb : String
class Departement
  + nomDepartement : String
  + moyenneDepartement() : float
class Enseignant
  - echelle : int
  - dateRecrut : Date
class Etudiant
  - anneeInscription : int
  + moyenneGenerale() : float
  + modulesSansNote() : void
class Module [green]
  - codeModule : int
  + moyenneModule() : float
class Amphi
  - nomAmphi : String
  - capacite : int
class Note [amber]
  - noteExamen : float
  - noteTP : float
  - noteProjet : float

Personne <|-- Enseignant
Personne <|-- Etudiant
Etablissement "1..1" *-- "1..*" Departement : constituer
Departement "1..1" o-- "1..*" Enseignant : appartenir
Departement "0..1" -- "1..1" Enseignant : chefDe
Enseignant "1..*" -- "1..1" Module : enseigner
Amphi "1..1" -- "0..*" Module : derouler
Etudiant "0..*" -- "1..6" Module : inscrire
Note .. Etudiant : classe-assoc
:::`
      }
    ]
  },
  {
    id: 'td3',
    number: 3,
    chapterId: 'ch4',
    official: true,
    title: 'TD 3 : Diagramme de Séquence',
    summary: 'Série n° 3 officielle (M353, 2IDL-S5) : Demande de devis, emprunt de livre en bibliothèque, fragments combinés (loop, opt, alt, ref, break) et solveur d’équations.',
    exercises: [
      {
        id: 'td3-ex1',
        title: 'Exercice 1 : Demande de devis (Vente en ligne)',
        modelId: 'td3-ex1-devis',
        statement: `Dans un système de vente en ligne, lorsqu’un **client** demande un devis, le **commercial** cherche le prix de base du **produit** et les remises accordées à la **catégorie client**, puis communique le devis au client.

**Travail à faire :** Établir le diagramme de séquence modélisant le scénario de demande d’un devis par un client.`,
        correction: `**Correction officielle (PDF du module)**

4 lignes de vie : \`Cl : Client\`, \`Cm : Commercial\`, \`P : Produit\`, \`Ca : Catégorie Client\`.

:::diagram
type: sequence
title: Correction officielle — TD3 Exercice 1 (Demande de devis)
actor Cl "Cl : Client"
participant Cm "Cm : Commercial"
participant P "P : Produit"
participant Ca "Ca : Catégorie Client"

Cl -> Cm : demandeDevis()
Cm -> P : getPrix()
P --> Cm : prixProduit
Cm -> Ca : calculRemise()
Ca --> Cm : remiseCalculee
Cm --> Cl : devis()
:::`
      },
      {
        id: 'td3-ex2',
        title: 'Exercice 2 : Scénario nominal d’emprunt d’un livre',
        modelId: 'td3-ex2-emprunt',
        statement: `À partir du diagramme de classes (\`Prêt\`, \`Etudiant\`, \`Livre\`, \`Bibliothécaire\`), modéliser le scénario nominal d’emprunt d’un livre :
1. La bibliothécaire saisit l’emprunt dans le système.
2. Le système vérifie \`carteValide()\` et \`getNbLivresEmpruntes()\` (<= 3).
3. Le système vérifie \`estDisponible()\` sur le livre.
4. Un nouveau \`Prêt\` est créé (\`«create»\`), le livre passe à \`setDisponible(false)\`, et le nombre de livres empruntés par l’étudiant est incrémenté.`,
        correction: `**Correction officielle (PDF du module)**

:::diagram
type: sequence
title: Correction officielle — TD3 Exercice 2 (Emprunter livre)
actor B "B : Bibliothécaire"
participant Sys ": Système"
participant E "E : Etudiant"
participant L "L : Livre"
participant P "P : Prêt"

B -> Sys : saisirEmprunt()
Sys -> E : carteValide()
E --> Sys : valide
Sys -> E : getNbLivresEmpruntes()
E --> Sys : nbLivres
Sys -> L : estDisponible()
L --> Sys : true
Sys -> P : «create» Pret(dateEmp, dateRet)
Sys -> L : setDisponible(false)
L --> Sys : ok
Sys -> E : incrementerLivresEmpruntes()
E --> Sys : ok
Sys --> B : pretSauvegarde
:::`
      },
      {
        id: 'td3-ex3',
        title: 'Exercice 3 : « Vérifier retard » & « Emprunter livre » avec fragments',
        modelId: 'td3-ex3-retard',
        statement: `Le CU *« Emprunter livre »* inclut *« Vérifier retard »* et est étendu par *« Suspendre étudiant »* (si un emprunt a une date limite dépassée).
1. Établir le diagramme de séquence de **« Vérifier retard »** (\`getPrets()\`, boucle sur chaque prêt \`dateRetourDepassee()\`, et si vrai \`setStatut("Suspendu")\`).
2. Rétablir le diagramme complet d’**« Emprunter livre »** avec \`alt\`, \`ref "Vérifier retard"\` et \`break [Statut=Suspendu]\`.`,
        correction: `**Correction officielle (PDF du module)**

1. **Diagramme « Vérifier retard »** (\`loop\` + \`opt\`) :

:::diagram
type: sequence
title: Correction officielle — TD3 Exo 3.1 (Vérifier retard)
participant App ": Application"
participant E "E : Etudiant"
participant P "P : Prêt"

App -> E : getPrets()
E --> App : listePrets
loop [for each Prêt]
  App -> P : dateRetourDepassee()
  P --> App : reponse
  opt [reponse == true]
    App -> E : setStatut("Suspendu")
    E --> App : statutModifie
  end
end
:::

2. **Diagramme « Emprunter livre » complet** (\`alt\` + \`ref\` + \`break\`) :

:::diagram
type: sequence
title: Correction officielle — TD3 Exo 3.2 (Emprunter livre avec fragments)
actor B "B : Bibliothécaire"
participant Sys ": Système"
participant E "E : Etudiant"
participant L "L : Livre"
participant P "P : Prêt"

B -> Sys : saisirEmprunt()
Sys -> E : getStatut()
E --> Sys : statut
alt [statut == Suspendu || nbLivres == 3]
  Sys --> B : pasDeDroitEmprunter
else [else]
  Sys -> L : estDisponible()
  L --> Sys : dispo
  alt [dispo == false]
    Sys --> B : livreNonDisponible
  else [else]
    ref "Vérifier retard"
    break [statut == Suspendu]
      Sys --> B : suspenduPourRetard
    end
    Sys -> P : «create» Pret()
    Sys -> L : setDisponible(false)
    Sys -> E : incrementerLivresEmpruntes()
    Sys --> B : pretSauvegarde
  end
end
:::`
      },
      {
        id: 'td3-ex4',
        title: 'Exercice 4 : Solveur d’équations (alt + ref)',
        modelId: 'td3-ex4-solveur',
        statement: `L’acteur \`Utilisateur\` propose une équation à résoudre à un \`Solveur Equation\`. Selon le type de l’équation, le solveur délègue soit au \`Solveur différentiel\` (scénario déjà spécifié **« Résolution différentielle »**), soit au \`Solveur polynomial\` (**« Résolution polynomiale »**).\`,
        correction: \`**Correction officielle (PDF du module)**

Utilisation d’un bloc \`alt\` combiné à deux fragments \`ref\` :

:::diagram
type: sequence
title: Correction officielle — TD3 Exercice 4 (Résoudre équation)
actor U "U : Utilisateur"
participant SE "SE : Solveur Equation"
participant SD "SD : Solveur Différentiel"
participant SP "SP : Solveur Polynomial"

U -> SE : resoudre(eq)
alt [eq est différentielle]
  SE -> SD : resolutionDifferentielle(eq)
  ref "Résolution différentielle"
  SD --> SE : reponseDiff
else [eq est polynomiale]
  SE -> SP : resolutionPolynomiale(eq)
  ref "Résolution polynomiale"
  SP --> SE : reponsePoly
end
SE --> U : solution
:::`
      }
    ]
  },
  {
    id: 'td4',
    number: 4,
    chapterId: 'ch5',
    official: false,
    title: 'TD 4 : Diagramme d’États-Transitions',
    summary: 'Série n° 4 officielle (M353, 2IDL-S5) : Boîte de vitesses automatique, cycle de vie d’un contrat et montre digitale multi-modes (avec état historique H).',
    exercises: [
      {
        id: 'td4-ex1',
        title: 'Exercice 1 : Boîte de vitesses automatique',
        modelId: 'td4-ex1-boite',
        statement: `Modéliser une boîte de vitesses automatique proposant \`P\` (Park), \`N\` (Neutral / point mort), \`R\` (Reverse / marche arrière) et \`D\` (Drive : 1re, 2e et 3e marche avant).
- Au démarrage, la boîte est au **point mort (N)**.
- Depuis N, on peut passer en **P**, en **R** ou en **1re marche avant**.
- Les marches avant s’enchaînent en séquence : \`1 → 2 → 3\` (accélération) et \`3 → 2 → 1\` (décélération).
- Seules la **1re marche avant**, **R** et **P** peuvent revenir directement au point mort **N**.`,
        correction: `:::warning Proposition de corrigé non officielle
Aucun corrigé PDF officiel n’est fourni pour le TD 4 dans l’archive du module M353. Cette proposition suit strictement les règles du Chapitre 5 : à vérifier selon les conventions vues en séance avec le Pr. El Mhouti.
:::

- État initial : \`N (Point mort)\`.
- \`D (Drive)\` peut être modélisé comme un **état composite séquentiel** regroupant \`1ère\`, \`2ème\` et \`3ème\`, où seule \`1ère\` possède une transition directe vers \`N\`.

:::diagram
type: state
dir: LR
title: Proposition non officielle — TD4 Exo 1 (Boîte automatique)
state P "P · Parking" [muted]
state N "N · Point mort" [accent]
  initial: true
state R "R · Marche arrière" [amber]
composite D "D · Drive (Marche avant)" [green]
  state V1 "1ère"
  state V2 "2ème"
  state V3 "3ème"
end

N -> P : enclencherP
P -> N : pointMort
N -> R : enclencherR
R -> N : pointMort
N -> V1 : enclencherD
V1 -> N : pointMort
V1 -> V2 : accelerer
V2 -> V3 : accelerer
V3 -> V2 : decelerer
V2 -> V1 : decelerer
:::`
      },
      {
        id: 'td4-ex2',
        title: 'Exercice 2 : Élaboration et exécution d’un contrat',
        modelId: 'td4-ex2-contrat',
        statement: `Pour établir un **contrat** :
- On commence par rédiger un **projet de contrat** (révisions et modifications itératives).
- Accepté informellement, il devient un **pré-accord** (qui peut encore être modifié et revenir à l’état *projet de contrat*).
- Une fois définitivement élaboré, le contrat est **signé**.
- Signé, il peut être rendu **exécutoire** par une des parties. Durant l’exécution, des discussions peuvent être réglées par un arbitre.
- Le contrat peut être **résilié** à tout moment (une fois signé / en exécution) et **expire** dès qu’il est exécuté.`,
        correction: `:::warning Proposition de corrigé non officielle
Aucun corrigé PDF officiel n’est fourni pour le TD 4 dans l’archive du module M353. À vérifier selon les conventions vues en séance.
:::

- États : \`ProjetContrat\` (initial, transition interne/réflexive \`reviser\`), \`PreAccord\`, \`Signe\`, \`EnExecution\` (transition interne \`on discussion / reglerParArbitre()\`), \`Resilie\` (final) et \`Expire\` (final).

:::diagram
type: state
dir: LR
title: Proposition non officielle — TD4 Exo 2 (Cycle d'un contrat)
state Projet "Projet de contrat" [accent]
  initial: true
  on reviser / modifierTermes()
state PreAccord "Pré-accord" [amber]
state Signe "Signé"
state Exec "Exécutoire / En exécution" [green]
  on discussion / arbitrage()
state Resilie "Résilié" [red]
  final: true
state Expire "Expiré" [muted]
  final: true

Projet -> PreAccord : accepterInformellement
PreAccord -> Projet : modifier
PreAccord -> Signe : signer
Signe -> Exec : rendreExecutoire
Signe -> Resilie : resilier
Exec -> Resilie : resilier
Exec -> Expire : finExecution
:::`
      },
      {
        id: 'td4-ex3',
        title: 'Exercice 3 : Montre digitale (modes, lumière, chrono H et réglage)',
        modelId: 'td4-ex3-montre',
        statement: `Une montre digitale dispose de 4 boutons (\`mode()\`, \`light()\`, \`s-s()\` pour start-stop, \`set()\`) et de 3 modes principaux : **affichage de l’heure**, **mode chronomètre** et **mode réglage** (heure, minutes, secondes).
1. Modéliser le comportement lié à \`mode()\` et \`light()\` (lumière allumée 2 secondes, réinitialisée si \`light()\` est rappelé).
2. En **mode chronomètre**, \`s-s()\` lance/arrête le chrono, \`set()\` le remet à zéro s’il est arrêté, et changer de mode conserve l’état courant du chrono (**état historique \`H\`**).
3. En **mode réglage**, \`s-s()\` parcourt \`Réglage heure → Réglage minutes → Réglage secondes\` (champ clignotant) et \`set()\` incrémente (ou remet les secondes à 0).`,
        correction: `:::warning Proposition de corrigé non officielle
Aucun corrigé PDF officiel n’est fourni pour le TD 4 dans l’archive du module M353. À vérifier selon les conventions vues en séance (notamment la région orthogonale pour \`light()\` et l’état historique \`H\` du chronomètre).
:::

- **Région 1 (Modes principaux)** : \`AffichageHeure\` —\`mode()\`→ \`Chronometre\` (composite avec \`H\`, sous-états \`Arrete\` et \`EnCours\`) —\`mode()\`→ \`Reglage\` (composite \`ReglageHeure\` → \`ReglageMinutes\` → \`ReglageSecondes\`) —\`mode()\`→ \`AffichageHeure\`.
- **Région 2 (Lumière, concurrente)** : \`Eteinte\` —\`light()\`→ \`Allumee\` (transition propre \`light()\` qui réarme le délai, et \`after(2s)\` → \`Eteinte\`).

:::diagram
type: state
dir: LR
title: Proposition non officielle — TD4 Exo 3 (Montre digitale avec H)
state Affichage "Affichage Heure" [accent]
  initial: true
  do / afficher(temps.toString())
composite Chrono "Mode Chronomètre" [green]
  history H "H" [amber]
  state ChStop "Chrono Arrêté"
    on set() / chrono.reinit()
  state ChRun "Chrono En cours"
    do / afficher(chrono.toString())
end
composite Reglage "Mode Réglage" [amber]
  state RegH "Réglage Heure"
    entry / clignoter(HEURE)
    on set() / incrementHeure()
  state RegM "Réglage Minutes"
    entry / clignoter(MINUTE)
    on set() / incrementMinute()
  state RegS "Réglage Secondes"
    entry / clignoter(SECONDE)
    on set() / resetSeconde()
end

Affichage -> H : mode()
ChStop -> ChRun : s-s() / start()
ChRun -> ChStop : s-s() / stop()
ChStop -> RegH : mode()
ChRun -> RegH : mode()
RegH -> RegM : s-s()
RegM -> RegS : s-s()
RegS -> RegH : s-s()
RegH -> Affichage : mode()
RegM -> Affichage : mode()
RegS -> Affichage : mode()
:::`
      }
    ]
  }
];
