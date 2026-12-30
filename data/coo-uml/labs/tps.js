window.UML_TPS = [
  {
    id: 'tp1',
    number: 1,
    chapterId: 'ch2',
    official: true,
    title: 'TP 1 : Agence de voyage (Cas d’utilisation)',
    summary: 'TP n° 1 officiel avec éléments de réponse PDF : modéliser les services d’une agence de voyage (transport avion/train, hébergement, taxi optionnel, facture et facture détaillée).',
    tasks: [
      {
        id: 'tp1-ex1',
        title: 'TP 1 : Application de gestion des voyages',
        modelId: 'tp1-voyage',
        statement: `Une agence de voyage informatise ses services : elle **vend des voyages** et gère le **transport** et l’**hébergement (hôtel)** des clients. Elle offre également la possibilité aux clients de disposer d’un **taxi** à l’arrivée pour se rendre à l’hôtel. Les voyages peuvent se faire par **avion** ou par **train**.

La vente d’un voyage est accomplie par l’établissement d’une **facture**. Les clients peuvent avoir la **facture détaillée** si elle est demandée.

**Travail à faire :** Établir le diagramme des cas d’utilisation modélisant l’application de gestion des voyages.`,
        correction: `**Correction officielle (PDF Corrigé TP1 & TP2)**

- Acteur : \`Agence\` relié à \`Vendre un voyage\`.
- Inclusions obligatoires (\`«include»\`) depuis \`Vendre un voyage\` vers : \`Transport\`, \`Hôtel\` et \`Facture\`.
- Généralisation : \`Train\` et \`Avion\` spécialisent \`Transport\`.
- Extensions optionnelles (\`«extend : si demandé»\`) : \`Taxi ..> Vendre un voyage\` et \`Facture détaillée ..> Facture\`.

:::diagram
type: usecase
title: Correction officielle — TP1 (Agence de voyage)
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
detail ..> facture : «extend : si demandé»
:::`
      }
    ]
  },
  {
    id: 'tp2',
    number: 2,
    chapterId: 'ch3',
    official: true,
    title: 'TP 2 : Gestion des projets 2IDL (Classes)',
    summary: 'TP n° 2 officiel avec corrigé PDF : projets étudiants 2IDL, composition livrables (2..*), agrégation groupes (4..5), chef d’équipe, classe-association Dépôt/Note et contraintes OCL.',
    tasks: [
      {
        id: 'tp2-ex1',
        title: 'TP 2 : Système de gestion des projets informatiques 2IDL',
        modelId: 'tp2-projets',
        statement: `Modéliser le système de gestion des projets informatiques de la filière 2IDL (FS Tétouan) :
- Chaque **Projet** (\`nom\`, \`semestre\`, \`anneeScolaire\`) est constitué d’au moins **2 livrables** (\`numero\`, \`deadline\`, \`description\`).
- Les **Étudiants** (\`nom\`, \`prenom\`) forment des **Groupes** de taille **4 ou 5 étudiants**. Dans chaque groupe, **un** étudiant est désigné **chef d’équipe**.
- Le groupe dépose chaque livrable à une \`date\` qui ne dépasse pas \`livrable.deadline\`, et reçoit une \`note\` comprise entre **0 et 20**.

**Travail à faire :** Proposer le diagramme de classes avec cardinalités, classe-association et contraintes.`,
        correction: `**Correction officielle (PDF Corrigé TP1 & TP2)**

- **Composition :** \`Projet (1) *-- (2..*) Livrable\`.
- **Agrégation + direction :** \`Groupe o-- (4..5 +membres) Etudiant\` et association \`diriger\` (\`1 +chef\` ↔ \`1\`).
- **Classe-association :** \`Depot\` (ou \`Note\`) portant \`-date\` et \`-note\`, rattachée à l’association \`deposer\` (\`0..*\` ↔ \`0..*\`) entre \`Livrable\` et \`Groupe\`.
- **Contraintes :** \`{date <= livrable.deadline}\` et \`{(0 <= note) and (note <= 20)}\`.

:::diagram
type: class
title: Correction officielle — TP2 (Projets 2IDL)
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
Etudiant "1" -- "1" Groupe : +chef diriger
:::`
      }
    ]
  },
  {
    id: 'tp3',
    number: 3,
    chapterId: 'ch4',
    official: false,
    title: 'TP 3 : Distributeur Automatique de Billets (Séquence)',
    summary: 'TP n° 3 officiel (à rendre) : modéliser le scénario nominal complet de retrait sur un DAB interconnecté à un groupement de banques.',
    tasks: [
      {
        id: 'tp3-ex1',
        title: 'TP 3 : Retrait d’argent sur un DAB',
        modelId: 'tp3-dab',
        statement: `Modéliser le déroulement normal d’un retrait sur un **DAB** d’un **groupement de banques** :
1. Le client insère la carte bancaire ; le DAB vérifie la validité de la carte et demande le code.
2. Si le code est valide, le DAB soumet une demande d’autorisation au **groupement de banques**, qui renvoie le solde autorisé.
3. Le DAB propose plusieurs montants ; le client saisit le montant.
4. Le DAB vérifie le montant par rapport au solde autorisé, puis demande si le client désire un ticket.
5. Le client répond, le DAB éjecte la carte (récupérée par le client), puis délivre les billets et le ticket (si demandé).`,
        correction: `:::warning Proposition de corrigé non officielle
Aucun corrigé PDF officiel n’est fourni pour le TP 3 dans l’archive du module M353 (compte rendu à rendre). À vérifier selon les conventions vues en séance.
:::

:::diagram
type: sequence
title: Proposition non officielle — TP3 (Scénario nominal DAB)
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
DAB --> Client : delivrerBillets()
Client -> DAB : recupererBilletsEtTicket()
:::`
      }
    ]
  },
  {
    id: 'tp4',
    number: 4,
    chapterId: 'ch5',
    official: false,
    title: 'TP 4 : Cycle de vie d’un Document (États-transitions)',
    summary: 'TP n° 4 officiel (à rendre) : modéliser tous les états d’un objet Document dans une bibliothèque (disponible, hors-prêt, emprunté, perdu, à enlever, retiré).',
    tasks: [
      {
        id: 'tp4-ex1',
        title: 'TP 4 : Vie d’un objet Document en bibliothèque',
        modelId: 'tp4-document',
        statement: `Modéliser le diagramme d’états-transitions d’un objet de type **Document** :
- À sa création, le document devient **Disponible** s’il n’est pas le seul exemplaire ; sinon il passe en **Hors-prêt** (consultation sur place). Lorsqu’il y a plusieurs exemplaires, le bibliothécaire peut aussi passer un exemplaire en **Hors-prêt**.
- Un document emprunté qui ne revient pas après plusieurs rappels est considéré **Perdu** ; il est retiré de la base après **1 an** (ou redevient **Disponible** s’il est retrouvé).
- En cas de détérioration, le document est marqué **À enlever** ; il peut alors être renouvelé (→ Disponible) ou retiré de la base (état final).
- Il n’y a pas de réservation d’un document indisponible.`,
        correction: `:::warning Proposition de corrigé non officielle
Aucun corrigé PDF officiel n’est fourni pour le TP 4 dans l’archive du module M353 (compte rendu à rendre). À vérifier selon les conventions vues en séance.
:::

:::diagram
type: state
dir: LR
title: Proposition non officielle — TP4 (Cycle d'un Document)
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
AEnlever -> Retire : retirerBase()
:::`
      }
    ]
  },
  {
    id: 'tp5',
    number: 5,
    chapterId: 'ch6',
    official: false,
    title: 'TP 5 : Atelier de réparation de véhicules (Activités)',
    summary: 'TP n° 5 officiel (à rendre) : diagramme d’activités partitionné en 4 couloirs (Chef d’atelier, Mécanicien, Magasinier, Comptable).',
    tasks: [
      {
        id: 'tp5-ex1',
        title: 'TP 5 : Traitement d’une réparation automobile',
        modelId: 'tp5-atelier',
        statement: `Modéliser le traitement d’une réparation dans un atelier automobile :
1. Le **chef d’atelier** saisit la fiche de réparation du véhicule (qui reste ouverte).
2. Les **mécaniciens** demandent les pièces de rechange au magasin et réalisent la réparation.
3. Le **magasinier** ne peut fournir de pièces que pour un véhicule ayant une fiche déjà ouverte, et saisit les pièces fournies depuis son interface.
4. Une fois la réparation terminée, le **chef d’atelier** teste le véhicule. Si tout est en ordre, il le place sur le parc et finalise la fiche (sinon retour aux mécaniciens).
5. Les fiches finalisées sont importées par le **comptable** dans le logiciel comptable.`,
        correction: `:::warning Proposition de corrigé non officielle
Aucun corrigé PDF officiel n’est fourni pour le TP 5 dans l’archive du module M353 (compte rendu à rendre). À vérifier selon les conventions vues en séance.
:::

:::diagram
type: activity
title: Proposition non officielle — TP5 (Atelier de réparation)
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
importer -> end
:::`
      }
    ]
  }
];
