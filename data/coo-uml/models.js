/* ==========================================================================
   COO en UML — Modèles de départ, modèles de référence et règles de validation
   déterministes pour l'Atelier UML (TD 1–4, TP 1–5 et gabarits des 7 diagrammes).
   ========================================================================== */
window.UML_MODELS = {
  /* --------------------- Gabarits rapides (7 diagrammes) ------------------- */
  templates: [
    {
      id: 'tpl-usecase',
      name: 'Cas d’utilisation',
      diagramType: 'usecase',
      code: `type: usecase
title: Nouveau diagramme de cas d'utilisation
system "Nom du système"
actor Utilisateur [primary]
actor SIExterne "SI Externe" [secondary, system]
uc action1 "Réaliser action principale" [accent]
uc auth "S'authentifier"
uc opt1 "Option facultative" [green]

Utilisateur -- action1 : «primary»
action1 -- SIExterne : «secondary»
action1 ..> auth : «include»
opt1 ..> action1 : «extend»`
    },
    {
      id: 'tpl-package',
      name: 'Packages',
      diagramType: 'package',
      code: `type: package
title: Architecture par packages
pkg presentation "Présentation" [accent]
  + EcranAccueil
  - Formatter
pkg metier "Métier" [green]
  + ServiceCommande
pkg donnees "Persistance" [amber]
  + Repository

presentation ..> metier : «import»
metier ..> donnees : «access»`
    },
    {
      id: 'tpl-class',
      name: 'Classes',
      diagramType: 'class',
      code: `type: class
title: Diagramme de classes
abstract Personne [accent]
  - nom : String
  + afficher() : void {abstract}
class Etudiant
  - code : String
  + afficher() : void
class Groupe [green]
  - numero : int

Personne <|-- Etudiant
Groupe "0..*" o-- "1..*" Etudiant`
    },
    {
      id: 'tpl-object',
      name: 'Objets',
      diagramType: 'object',
      code: `type: object
title: Diagramme d'objets (instances)
object e1 "sara : Etudiant" [accent]
  nom = "Sara"
  niveau = "2IDL-S5"
object g1 "g1 : Groupe" [green]
  numero = 1

g1 -- e1 : membre`
    },
    {
      id: 'tpl-sequence',
      name: 'Séquence',
      diagramType: 'sequence',
      code: `type: sequence
title: Scénario d'interaction
actor Client "c : Client"
participant Sys ": Système"
participant Service "s : Service"

Client -> Sys : demander(param)
alt [param valide]
  Sys -> Service : executer(param)
  Service --> Sys : resultat
  Sys --> Client : afficher(resultat)
else [invalide]
  Sys --> Client : afficherErreur()
end`
    },
    {
      id: 'tpl-state',
      name: 'États-transitions',
      diagramType: 'state',
      code: `type: state
dir: LR
title: Cycle de vie d'un objet
state Initial "Créé" [accent]
  initial: true
state Actif "En cours" [green]
  entry / demarrer()
  do / traiter()
state Termine "Terminé" [muted]
  final: true

Initial -> Actif : valider() [pret == true]
Actif -> Termine : achever()`
    },
    {
      id: 'tpl-activity',
      name: 'Activités',
      diagramType: 'activity',
      code: `type: activity
title: Flux d'activités partitionné
lane acteur "Acteur"
  start
  action saisie "Saisir demande" [accent]
  end
lane systeme "Système"
  decision ok "Valide ?"
  action traiter "Traiter la demande" [green]
  action rejeter "Notifier refus" [red]

start -> saisie
saisie -> ok
ok -> traiter : [oui]
ok -> rejeter : [else]
traiter -> end
rejeter -> end`
    }
  ],

  /* -------------------- Exercices TD & TP vérifiables --------------------- */
  exercises: {
    'td1-ex1-borne': {
      id: 'td1-ex1-borne',
      title: 'TD 1 · Exo 1 — Borne automatique',
      expectedType: 'usecase',
      official: true,
      starter: `type: usecase
title: TD1 Exo 1 — Borne automatique du magasin
system "Borne automatique"
actor Client [primary]
uc cmd "Commander sur place"
uc retirer "Retirer produits"
# TODO : ajouter "Saisir code client" (obligatoire) et "Procéder au paiement" (conditionnel)

Client -- cmd
Client -- retirer`,
      solution: `type: usecase
title: TD1 Exo 1 — Borne automatique du magasin
system "Application de la borne automatique du magasin"
actor Client [primary]
uc cmd "Commander sur place"
uc retirer "Retirer produits" [accent]
uc code "Saisir code client"
uc payer "Procéder au paiement" [green]

Client -- cmd
Client -- retirer
retirer ..> code : «include»
payer ..> retirer : «extend»`,
      checks: [
        { kind: 'type', value: 'usecase', label: 'Diagramme de type cas d’utilisation (type: usecase)' },
        { kind: 'actor', match: 'client', label: 'Acteur « Client » déclaré' },
        { kind: 'usecase', match: 'command', label: 'CU « Commander sur place » présent' },
        { kind: 'usecase', match: 'retir', label: 'CU « Retirer produits » présent' },
        { kind: 'usecase', match: 'code', label: 'CU « Saisir code client » présent' },
        { kind: 'usecase', match: 'paie|pay', label: 'CU « Procéder au paiement » présent' },
        { kind: 'ucRelation', relKind: 'include', fromMatch: 'retir', toMatch: 'code', label: 'Inclusion obligatoire : Retirer ..> Saisir code («include»)' },
        { kind: 'ucRelation', relKind: 'extend', fromMatch: 'paie|pay', toMatch: 'retir', label: 'Extension conditionnelle dans le bon sens : Paiement ..> Retirer («extend»)' }
      ]
    },
    'td1-ex2-salles': {
      id: 'td1-ex2-salles',
      title: 'TD 1 · Exo 2 — Réservation salles',
      expectedType: 'usecase',
      official: true,
      starter: `type: usecase
title: TD1 Exo 2 — Réservation de salles et matériel
system "Système de réservation"
actor Enseignant [primary]
actor Directeur [secondary]
uc planning "Consulter planning salles"
# TODO : ajouter Responsable filière (hérite d'Enseignant), Réserver ressources, Vérifier disponibilité («include»), Salle & Matériel

Enseignant -- planning : «primary»
planning -- Directeur : «secondary»`,
      solution: `type: usecase
title: TD1 Exo 2 — Réservation de salles et matériel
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
mat --|> reserver`,
      checks: [
        { kind: 'type', value: 'usecase', label: 'Diagramme de cas d’utilisation (type: usecase)' },
        { kind: 'actor', match: 'enseignant', label: 'Acteur « Enseignant » présent' },
        { kind: 'actor', match: 'responsable', label: 'Acteur « Responsable filière » présent' },
        { kind: 'actor', match: 'directeur', label: 'Acteur « Directeur » présent' },
        { kind: 'ucRelation', relKind: 'generalization', fromMatch: 'responsable', toMatch: 'enseignant', label: 'Généralisation d’acteur : Responsable --|> Enseignant' },
        { kind: 'ucRelation', relKind: 'include', fromMatch: 'reserv', toMatch: 'dispo', label: 'Inclusion obligatoire : Réserver ..> Vérifier disponibilité' }
      ]
    },
    'td1-ex3-biblio': {
      id: 'td1-ex3-biblio',
      title: 'TD 1 · Exo 3 — Bibliothèque',
      expectedType: 'usecase',
      official: true,
      starter: `type: usecase
title: TD1 Exo 3 — Bibliothèque universitaire
system "Système de gestion de la bibliothèque"
actor Biblio "Bibliothécaire" [primary]
actor Etudiant "Étudiant" [secondary]
uc emprunter "Emprunter document"
uc auth "S'authentifier"
# TODO : ajouter Stagiaire/Permanent, Classifier, Retourner, Consulter, Louer roman («extend») et spécialisations d'emprunt

Etudiant -- emprunter : «primary»
emprunter ..> auth : «include»`,
      solution: `type: usecase
title: TD1 Exo 3 — Bibliothèque universitaire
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
louer ..> emprunter : «extend»`,
      checks: [
        { kind: 'type', value: 'usecase', label: 'Diagramme de cas d’utilisation' },
        { kind: 'actor', match: 'etudiant', label: 'Acteur « Étudiant » présent' },
        { kind: 'actor', match: 'biblio', label: 'Acteur « Bibliothécaire » présent' },
        { kind: 'usecase', match: 'auth', label: 'CU « S’authentifier » présent' },
        { kind: 'ucRelation', relKind: 'include', fromMatch: 'emprunt', toMatch: 'auth', label: 'Emprunter ..> S’authentifier («include»)' },
        { kind: 'ucRelation', relKind: 'extend', fromMatch: 'louer|roman', toMatch: 'emprunt', label: 'Louer roman ..> Emprunter («extend»)' }
      ]
    },
    'tp1-voyage': {
      id: 'tp1-voyage',
      title: 'TP 1 — Agence de voyage',
      expectedType: 'usecase',
      official: true,
      starter: `type: usecase
title: TP 1 — Agence de voyage
system "Application de gestion des voyages"
actor Agence [primary]
uc vendre "Vendre un voyage" [accent]
uc transport "Transport"
uc hotel "Hôtel"
uc facture "Facture"
# TODO : ajouter Train/Avion (généralisation), Taxi («extend» sur vendre), Facture détaillée («extend» sur facture)

Agence -- vendre
vendre ..> transport : «include»
vendre ..> hotel : «include»
vendre ..> facture : «include»`,
      solution: `type: usecase
title: TP 1 — Agence de voyage
system "Application de gestion des voyages"
actor Agence [primary]
uc vendre "Vendre un voyage" [accent]
uc transport "Transport"
uc train "Train"
uc avion "Avion"
uc hotel "Hôtel"
uc taxi "Taxi" [green]
uc facture "Facture"
uc detail "Facture détaillée" [green]

Agence -- vendre
vendre ..> transport : «include»
vendre ..> hotel : «include»
vendre ..> facture : «include»
train --|> transport
avion --|> transport
taxi ..> vendre : «extend : si demandé»
detail ..> facture : «extend : si demandé»`,
      checks: [
        { kind: 'type', value: 'usecase', label: 'Diagramme de cas d’utilisation' },
        { kind: 'ucRelation', relKind: 'include', fromMatch: 'vendre|voyage', toMatch: 'transport', label: 'Vendre un voyage ..> Transport («include»)' },
        { kind: 'ucRelation', relKind: 'include', fromMatch: 'vendre|voyage', toMatch: 'hotel', label: 'Vendre un voyage ..> Hôtel («include»)' },
        { kind: 'ucRelation', relKind: 'include', fromMatch: 'vendre|voyage', toMatch: 'facture', label: 'Vendre un voyage ..> Facture («include»)' },
        { kind: 'ucRelation', relKind: 'generalization', fromMatch: 'train', toMatch: 'transport', label: 'Généralisation : Train --|> Transport' },
        { kind: 'ucRelation', relKind: 'generalization', fromMatch: 'avion', toMatch: 'transport', label: 'Généralisation : Avion --|> Transport' },
        { kind: 'ucRelation', relKind: 'extend', fromMatch: 'taxi', toMatch: 'vendre|voyage', label: 'Extension : Taxi ..> Vendre un voyage («extend»)' },
        { kind: 'ucRelation', relKind: 'extend', fromMatch: 'detail', toMatch: 'facture', label: 'Extension : Facture détaillée ..> Facture («extend»)' }
      ]
    },
    'td2-ex1-bouteille': {
      id: 'td2-ex1-bouteille',
      title: 'TD 2 · Exo 1 — Bouteilles',
      expectedType: 'class',
      official: true,
      starter: `type: class
title: TD2 Exo 1 — Bouteilles d'eau
class Bouteille [accent]
  - hauteur : float
  - largeur : float
  - longueur : float
  - volumeMax : float
  - volume : float
  - ouverte : boolean = false
  + ouvrirBouteille() : void
  + fermerBouteille() : void
# TODO : ajouter BouteilleEauMinerale et BouteilleEauSource héritant de Bouteille`,
      solution: `type: class
title: TD2 Exo 1 — Bouteilles d'eau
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

Bouteille <|-- BouteilleEauMinerale
Bouteille <|-- BouteilleEauSource`,
      checks: [
        { kind: 'type', value: 'class', label: 'Diagramme de classes (type: class)' },
        { kind: 'class', match: '^bouteille$', label: 'Classe « Bouteille » définie' },
        { kind: 'class', match: 'minerale', label: 'Sous-classe « BouteilleEauMinerale » définie' },
        { kind: 'class', match: 'source', label: 'Sous-classe « BouteilleEauSource » définie' },
        { kind: 'classRel', relKind: 'extends', fromMatch: 'minerale', toMatch: '^bouteille$', label: 'Héritage : BouteilleEauMinerale --|> Bouteille' },
        { kind: 'classRel', relKind: 'extends', fromMatch: 'source', toMatch: '^bouteille$', label: 'Héritage : BouteilleEauSource --|> Bouteille' }
      ]
    },
    'td2-ex2-ihm': {
      id: 'td2-ex2-ihm',
      title: 'TD 2 · Exo 2 — Composants IHM',
      expectedType: 'class',
      official: true,
      starter: `type: class
title: TD2 Exo 2 — Composants graphiques IHM
class ComposantGraphique [accent]
class Bouton
class Fenetre [green]
# TODO : compléter BoutonVal, BoutonAnn, ChampEdit, Label, BarreMenu, Menu, ItemMenu et les agrégations

ComposantGraphique <|-- Bouton
ComposantGraphique <|-- Fenetre`,
      solution: `type: class
title: TD2 Exo 2 — Composants graphiques IHM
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
Menu "0..*" o-- "1..*" ItemMenu`,
      checks: [
        { kind: 'type', value: 'class', label: 'Diagramme de classes' },
        { kind: 'class', match: 'composant', label: 'Classe mère « ComposantGraphique » présente' },
        { kind: 'classRel', relKind: 'extends', fromMatch: 'fenetre', toMatch: 'composant', label: 'Fenetre hérite de ComposantGraphique' },
        { kind: 'classRel', relKind: 'aggregation', fromMatch: 'fenetre', toMatch: 'composant', label: 'Fenetre agrège ComposantGraphique (o--)' },
        { kind: 'class', match: 'menu', label: 'Classes BarreMenu / Menu / ItemMenu présentes' }
      ]
    },
    'td2-ex3-bus': {
      id: 'td2-ex3-bus',
      title: 'TD 2 · Exo 3 — Bus scolaire',
      expectedType: 'class',
      official: true,
      starter: `type: class
title: TD2 Exo 3 — Transport scolaire
class Personne [accent]
  - nom : String
  - age : int
class Bus [green]
  - numMatricule : String
  - poidsTotal : float
# TODO : ajouter Conducteur, Eleve, Classe, Carrosserie, Roue (6), Siege, Vitre et leurs relations`,
      solution: `type: class
title: TD2 Exo 3 — Transport scolaire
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
class Bus [green]
  - numMatricule : String
  - dateMiseEnService : Date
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
Bus "1" *-- "1..*" Vitre`,
      checks: [
        { kind: 'type', value: 'class', label: 'Diagramme de classes' },
        { kind: 'classRel', relKind: 'extends', fromMatch: 'conducteur', toMatch: 'personne', label: 'Conducteur hérite de Personne' },
        { kind: 'classRel', relKind: 'extends', fromMatch: 'eleve', toMatch: 'personne', label: 'Eleve hérite de Personne' },
        { kind: 'classRel', relKind: 'composition|aggregation', fromMatch: 'bus', toMatch: 'roue', cardMatch: '6', label: 'Bus contient 6 Roues (cardinalité 6 ou 4..6)' },
        { kind: 'classRel', relKind: 'composition|aggregation', fromMatch: 'bus', toMatch: 'carrosserie', label: 'Bus contient Carrosserie' }
      ]
    },
    'td2-ex4-universite': {
      id: 'td2-ex4-universite',
      title: 'TD 2 · Exo 4 — Université',
      expectedType: 'class',
      official: true,
      starter: `type: class
title: TD2 Exo 4 — Gestion des cours universitaires
abstract Personne [accent]
  - nom : String
  - prenom : String
  - email : String
  + afficherFicheInfo() : void {abstract}
class Enseignant
  - echelle : int
class Etudiant
  - anneeInscription : int
# TODO : ajouter Etablissement, Departement, Module, Amphi, Note (classe-association) et cardinalité 1..6

Personne <|-- Enseignant
Personne <|-- Etudiant`,
      solution: `type: class
title: TD2 Exo 4 — Gestion des cours universitaires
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
Note .. Etudiant : classe-assoc`,
      checks: [
        { kind: 'type', value: 'class', label: 'Diagramme de classes' },
        { kind: 'class', match: 'personne', requireAbstract: true, label: 'Classe abstraite « Personne » déclarée' },
        { kind: 'classRel', relKind: 'extends', fromMatch: 'enseignant', toMatch: 'personne', label: 'Enseignant hérite de Personne' },
        { kind: 'classRel', relKind: 'extends', fromMatch: 'etudiant', toMatch: 'personne', label: 'Etudiant hérite de Personne' },
        { kind: 'classRel', relKind: 'association', fromMatch: 'etudiant', toMatch: 'module', cardMatch: '6', label: 'Inscription Etudiant — Module limitée à 6 (0..6 ou 1..6)' },
        { kind: 'class', match: 'note', label: 'Classe-association « Note » présente' }
      ]
    },
    'tp2-projets': {
      id: 'tp2-projets',
      title: 'TP 2 — Projets 2IDL',
      expectedType: 'class',
      official: true,
      starter: `type: class
title: TP 2 — Gestion des projets 2IDL
class Projet [accent]
  - nom : String
  - semestre : String
class Livrable
  - numero : int
  - deadline : Date
class Groupe [green]
  - numero : int
class Etudiant
  - nom : String
  - prenom : String
# TODO : ajouter la composition Projet *-- (2..*) Livrable, agrégation Groupe o-- (4..5) Etudiant, chef d'équipe et classe-association Depot/Note`,
      solution: `type: class
title: TP 2 — Gestion des projets 2IDL
class Projet [accent]
  - nom : String
  - semestre : String
  - anneeScolaire : String
class Livrable
  - numero : int
  - deadline : Date
  - description : String
class Groupe [green]
  - numero : int
  + creerGroupe() : void
class Etudiant
  - nom : String
  - prenom : String
class Depot [amber]
  - date : Date
  - note : float
note Regles "Contraintes"
  {date <= livrable.deadline}
  {(0 <= note) and (note <= 20)}

Projet "1" *-- "2..*" Livrable
Livrable "0..*" -- "0..*" Groupe : deposer
Depot .. Livrable : classe-assoc
Regles .. Depot
Groupe "0..*" o-- "4..5" Etudiant : +membres
Etudiant "1" -- "1" Groupe : +chef diriger`,
      checks: [
        { kind: 'type', value: 'class', label: 'Diagramme de classes' },
        { kind: 'classRel', relKind: 'composition', fromMatch: 'projet', toMatch: 'livrable', cardMatch: '2\\.\\.\\*', label: 'Composition Projet *-- Livrable avec cardinalité 2..*' },
        { kind: 'classRel', relKind: 'aggregation', fromMatch: 'groupe', toMatch: 'etudiant', cardMatch: '4\\.\\.5', label: 'Agrégation Groupe o-- Etudiant avec cardinalité 4..5' },
        { kind: 'class', match: 'depot|note', label: 'Classe-association Depot (ou Note) présente' },
        { kind: 'classRel', relKind: 'association', fromMatch: 'etudiant|groupe', toMatch: 'groupe|etudiant', label: 'Association chef d’équipe (diriger) entre Etudiant et Groupe' }
      ]
    },
    'td3-ex1-devis': {
      id: 'td3-ex1-devis',
      title: 'TD 3 · Exo 1 — Demande de devis',
      expectedType: 'sequence',
      official: true,
      starter: `type: sequence
title: TD3 Exo 1 — Demande de devis
actor Cl "Cl : Client"
participant Cm "Cm : Commercial"
participant P "P : Produit"
participant Ca "Ca : Catégorie Client"

Cl -> Cm : demandeDevis()
# TODO : interroger Produit (prix) puis Catégorie Client (remise) et retourner le devis au Client`,
      solution: `type: sequence
title: TD3 Exo 1 — Demande de devis
actor Cl "Cl : Client"
participant Cm "Cm : Commercial"
participant P "P : Produit"
participant Ca "Ca : Catégorie Client"

Cl -> Cm : demandeDevis()
Cm -> P : getPrix()
P --> Cm : prixProduit
Cm -> Ca : calculRemise()
Ca --> Cm : remiseCalculee
Cm --> Cl : devis()`,
      checks: [
        { kind: 'type', value: 'sequence', label: 'Diagramme de séquence (type: sequence)' },
        { kind: 'participant', match: 'client|cl', label: 'Ligne de vie Client présente' },
        { kind: 'participant', match: 'commercial|cm', label: 'Ligne de vie Commercial présente' },
        { kind: 'participant', match: 'produit|p', label: 'Ligne de vie Produit présente' },
        { kind: 'participant', match: 'cat|remise|ca', label: 'Ligne de vie Catégorie Client présente' },
        { kind: 'seqMinMessages', count: 5, label: 'Au moins 5 messages chronologiques (appels + retours)' }
      ]
    },
    'td3-ex2-emprunt': {
      id: 'td3-ex2-emprunt',
      title: 'TD 3 · Exo 2 — Emprunt livre',
      expectedType: 'sequence',
      official: true,
      starter: `type: sequence
title: TD3 Exo 2 — Emprunter un livre
actor B "B : Bibliothécaire"
participant Sys ": Système"
participant E "E : Etudiant"
participant L "L : Livre"
participant P "P : Prêt"

B -> Sys : saisirEmprunt()
# TODO : vérifier carteValide(), getNbLivresEmpruntes(), estDisponible(), créer Prêt, setDisponible(false), incrémenter`,
      solution: `type: sequence
title: TD3 Exo 2 — Emprunter un livre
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
Sys --> B : pretSauvegarde`,
      checks: [
        { kind: 'type', value: 'sequence', label: 'Diagramme de séquence' },
        { kind: 'seqMessage', match: 'carte', label: 'Vérification de la validité de la carte' },
        { kind: 'seqMessage', match: 'disponible', label: 'Vérification de la disponibilité du livre' },
        { kind: 'seqMessage', match: 'create|creer|pret', label: 'Création du nouvel objet Prêt («create»)' },
        { kind: 'seqMessage', match: 'increment', label: 'Incrémentation du compteur de livres empruntés' }
      ]
    },
    'td3-ex3-retard': {
      id: 'td3-ex3-retard',
      title: 'TD 3 · Exo 3 — Vérifier retard',
      expectedType: 'sequence',
      official: true,
      starter: `type: sequence
title: TD3 Exo 3 — Vérifier retard (loop + opt)
participant App ": Application"
participant E "E : Etudiant"
participant P "P : Prêt"

App -> E : getPrets()
E --> App : listePrets
# TODO : ajouter un fragment loop [pour chaque prêt] contenant un opt [en retard] -> setStatut("Suspendu")`,
      solution: `type: sequence
title: TD3 Exo 3 — Vérifier retard (loop + opt)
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
end`,
      checks: [
        { kind: 'type', value: 'sequence', label: 'Diagramme de séquence' },
        { kind: 'seqFragment', op: 'loop', label: 'Fragment combiné « loop » pour parcourir les prêts' },
        { kind: 'seqFragment', op: 'opt', label: 'Fragment combiné « opt » pour la suspension conditionnelle' },
        { kind: 'seqMessage', match: 'statut|suspend', label: 'Appel setStatut("Suspendu") sur Etudiant' }
      ]
    },
    'td3-ex4-solveur': {
      id: 'td3-ex4-solveur',
      title: 'TD 3 · Exo 4 — Solveur d’équations',
      expectedType: 'sequence',
      official: true,
      starter: `type: sequence
title: TD3 Exo 4 — Résoudre équation
actor U "U : Utilisateur"
participant SE "SE : Solveur Equation"
participant SD "SD : Solveur Différentiel"
participant SP "SP : Solveur Polynomial"

U -> SE : resoudre(eq)
# TODO : ajouter un fragment alt avec deux ref ("Résolution différentielle" et "Résolution polynomiale")`,
      solution: `type: sequence
title: TD3 Exo 4 — Résoudre équation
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
SE --> U : solution`,
      checks: [
        { kind: 'type', value: 'sequence', label: 'Diagramme de séquence' },
        { kind: 'seqFragment', op: 'alt', label: 'Fragment combiné « alt » selon le type d’équation' },
        { kind: 'seqRef', match: 'diff', label: 'Fragment « ref » vers Résolution différentielle' },
        { kind: 'seqRef', match: 'poly', label: 'Fragment « ref » vers Résolution polynomiale' }
      ]
    },
    'tp3-dab': {
      id: 'tp3-dab',
      title: 'TP 3 — Retrait DAB (Non officiel)',
      expectedType: 'sequence',
      official: false,
      starter: `type: sequence
title: TP 3 — Distributeur Automatique de Billets (DAB)
actor Client "c : Client"
participant DAB "dab : DAB"
participant GB ": GroupementBanques"

Client -> DAB : insererCarte()
DAB -> DAB : verifierValiditeCarte()
# TODO : compléter demande code, autorisation banque, choix montant, ticket optionnel (opt), éjection carte et billets`,
      solution: `type: sequence
title: TP 3 — Distributeur Automatique de Billets (DAB)
actor Client "c : Client"
participant DAB "dab : DAB"
participant GB ": GroupementBanques"

Client -> DAB : insererCarte()
DAB -> DAB : verifierValiditeCarte()
DAB --> Client : demanderCode()
Client -> DAB : saisirCode(pin)
DAB -> DAB : verifierCode(pin)
DAB -> GB : demanderAutorisation(carte)
GB --> DAB : soldeAutorise
DAB --> Client : proposerMontants()
Client -> DAB : saisirMontant(m)
DAB -> DAB : verifierMontant(m, soldeAutorise)
DAB --> Client : demanderTicket()
Client -> DAB : repondreTicket(choix)
DAB --> Client : ejecterCarte()
Client -> DAB : recupererCarte()
opt [choix == oui]
  DAB --> Client : delivrerTicket()
end
DAB --> Client : delivrerBillets()`,
      checks: [
        { kind: 'type', value: 'sequence', label: 'Diagramme de séquence' },
        { kind: 'participant', match: 'client', label: 'Acteur Client présent' },
        { kind: 'participant', match: 'dab', label: 'Participant DAB présent' },
        { kind: 'participant', match: 'banque|gb', label: 'Participant Groupement de banques présent' },
        { kind: 'seqMessage', match: 'autoris|solde', label: 'Échange d’autorisation avec le groupement de banques' },
        { kind: 'seqMessage', match: 'billet', label: 'Délivrance des billets' }
      ]
    },
    'td4-ex1-boite': {
      id: 'td4-ex1-boite',
      title: 'TD 4 · Exo 1 — Boîte automatique',
      expectedType: 'state',
      official: false,
      starter: `type: state
dir: LR
title: TD4 Exo 1 — Boîte de vitesses automatique
state N "N · Point mort" [accent]
  initial: true
state P "P · Parking"
state R "R · Marche arrière"
# TODO : ajouter les marches avant 1ère, 2ème, 3ème et les transitions autorisées vers N

N -> P : enclencherP
P -> N : pointMort`,
      solution: `type: state
dir: LR
title: TD4 Exo 1 — Boîte de vitesses automatique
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
V2 -> V1 : decelerer`,
      checks: [
        { kind: 'type', value: 'state', label: 'Diagramme d’états-transitions (type: state)' },
        { kind: 'stateInitial', match: 'point mort|^n$', label: 'État initial = Point mort (N)' },
        { kind: 'state', match: 'park|^p$', label: 'État Parking (P) présent' },
        { kind: 'state', match: 'arriere|^r$', label: 'État Marche arrière (R) présent' },
        { kind: 'stateNoDirect', fromMatch: '2|3', toMatch: 'point mort|^n$', label: 'Règle respectée : 2e et 3e ne reviennent PAS directement à N' }
      ]
    },
    'td4-ex2-contrat': {
      id: 'td4-ex2-contrat',
      title: 'TD 4 · Exo 2 — Contrat',
      expectedType: 'state',
      official: false,
      starter: `type: state
dir: LR
title: TD4 Exo 2 — Élaboration d'un contrat
state Projet "Projet de contrat" [accent]
  initial: true
state PreAccord "Pré-accord"
# TODO : ajouter Signé, Exécutoire, Résilié (final), Expiré (final) et les transitions

Projet -> PreAccord : accepterInformellement`,
      solution: `type: state
dir: LR
title: TD4 Exo 2 — Élaboration d'un contrat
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
Exec -> Expire : finExecution`,
      checks: [
        { kind: 'type', value: 'state', label: 'Diagramme d’états-transitions' },
        { kind: 'stateInitial', match: 'projet', label: 'État initial = Projet de contrat' },
        { kind: 'state', match: 'pre.?accord', label: 'État Pré-accord présent' },
        { kind: 'state', match: 'sign', label: 'État Signé présent' },
        { kind: 'state', match: 'exec', label: 'État Exécutoire / En exécution présent' },
        { kind: 'stateFinal', match: 'expir|resili', label: 'État final (Expiré / Résilié) présent' }
      ]
    },
    'td4-ex3-montre': {
      id: 'td4-ex3-montre',
      title: 'TD 4 · Exo 3 — Montre digitale',
      expectedType: 'state',
      official: false,
      starter: `type: state
dir: LR
title: TD4 Exo 3 — Montre digitale
state Affichage "Affichage Heure" [accent]
  initial: true
composite Chrono "Mode Chronomètre" [green]
  history H "H"
  state ChStop "Chrono Arrêté"
  state ChRun "Chrono En cours"
end
# TODO : ajouter Mode Réglage (Heure/Minutes/Secondes) et transitions mode() / s-s()

Affichage -> H : mode()
ChStop -> ChRun : s-s() / start()`,
      solution: `type: state
dir: LR
title: TD4 Exo 3 — Montre digitale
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
RegS -> Affichage : mode()`,
      checks: [
        { kind: 'type', value: 'state', label: 'Diagramme d’états-transitions' },
        { kind: 'state', match: 'affichage|heure', label: 'Mode Affichage de l’heure présent' },
        { kind: 'stateKind', kindValue: 'history', label: 'État historique (H) utilisé pour le chronomètre' },
        { kind: 'state', match: 'regl', label: 'Sous-états de réglage (heure/minutes/secondes) présents' }
      ]
    },
    'tp4-document': {
      id: 'tp4-document',
      title: 'TP 4 — Document bibliothèque',
      expectedType: 'state',
      official: false,
      starter: `type: state
dir: LR
title: TP 4 — Vie d'un Document en bibliothèque
decision initChoice
state Dispo "Disponible" [green]
state HorsPret "Hors-prêt" [amber]
# TODO : ajouter Emprunté, Perdu (after(1 an)), À enlever et Retiré (final)

initChoice -> Dispo : [nbExemplaires > 1]
initChoice -> HorsPret : [nbExemplaires == 1]`,
      solution: `type: state
dir: LR
title: TP 4 — Vie d'un Document en bibliothèque
decision initChoice
state Dispo "Disponible" [green]
state HorsPret "Hors-prêt" [amber]
state Emprunte "Emprunté" [accent]
state Perdu "Perdu" [red]
state AEnlever "À enlever" [red]
state Retire "Retiré de la base" [muted]
  final: true

initChoice -> Dispo : [nbExemplaires > 1]
initChoice -> HorsPret : [nbExemplaires == 1]
Dispo -> HorsPret : marquerHorsPret() [nbExemplaires > 1]
Dispo -> Emprunte : emprunter()
Emprunte -> Dispo : retourner()
Emprunte -> Perdu : depasserRappels()
Perdu -> Dispo : retrouver()
Perdu -> Retire : after(1 an)
Dispo -> AEnlever : deteriorer()
HorsPret -> AEnlever : deteriorer()
AEnlever -> Dispo : renouveler()
AEnlever -> Retire : retirerBase()`,
      checks: [
        { kind: 'type', value: 'state', label: 'Diagramme d’états-transitions' },
        { kind: 'state', match: 'dispo', label: 'État Disponible présent' },
        { kind: 'state', match: 'hors', label: 'État Hors-prêt présent' },
        { kind: 'state', match: 'emprunt', label: 'État Emprunté présent' },
        { kind: 'state', match: 'perdu', label: 'État Perdu présent' },
        { kind: 'state', match: 'enlever', label: 'État À enlever présent' },
        { kind: 'stateTransition', match: 'after|1 an', label: 'Événement temporel after(1 an) modélisé' }
      ]
    },
    'tp5-atelier': {
      id: 'tp5-atelier',
      title: 'TP 5 — Atelier réparation',
      expectedType: 'activity',
      official: false,
      starter: `type: activity
title: TP 5 — Traitement d'une réparation automobile
lane chef "Chef d'atelier"
  start
  action ouvrir "Saisir fiche de réparation" [accent]
lane meca "Mécanicien"
  action reparer "Réaliser la réparation"
# TODO : ajouter les partitions Magasinier et Comptable, la décision de test, la finalisation et end

start -> ouvrir
ouvrir -> reparer`,
      solution: `type: activity
title: TP 5 — Traitement d'une réparation automobile
lane chef "Chef d'atelier"
  start
  action ouvrir "Saisir fiche de réparation" [accent]
  action tester "Tester le véhicule"
  decision ok "Tout est en ordre ?"
  action finaliser "Placer sur parc & finaliser fiche" [green]
lane meca "Mécanicien"
  action demander "Demander pièces au magasin"
  action reparer "Réaliser la réparation"
lane mag "Magasinier"
  decision ficheOk "Fiche ouverte ?"
  action fournir "Fournir & saisir pièces" [amber]
lane compt "Comptable"
  action importer "Importer fiche en comptabilité" [green]
  end

start -> ouvrir
ouvrir -> demander
demander -> ficheOk
ficheOk -> fournir : [oui]
fournir -> reparer
reparer -> tester
tester -> ok
ok -> finaliser : [oui]
ok -> reparer : [else]
finaliser -> importer
importer -> end`,
      checks: [
        { kind: 'type', value: 'activity', label: 'Diagramme d’activités (type: activity)' },
        { kind: 'lane', match: 'chef', label: 'Partition « Chef d’atelier » présente' },
        { kind: 'lane', match: 'meca', label: 'Partition « Mécanicien » présente' },
        { kind: 'lane', match: 'magas', label: 'Partition « Magasinier » présente' },
        { kind: 'lane', match: 'compt', label: 'Partition « Comptable » présente' },
        { kind: 'activityKind', kindValue: 'decision', label: 'Nœud de décision présent (contrôle / test)' },
        { kind: 'activityKind', kindValue: 'start', label: 'Nœud initial (start) présent' },
        { kind: 'activityKind', kindValue: 'end', label: 'Nœud final (end) présent' }
      ]
    }
  }
};
