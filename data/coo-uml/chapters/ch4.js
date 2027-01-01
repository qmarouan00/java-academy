window.UML_CHAPTERS = window.UML_CHAPTERS || [];
window.UML_CHAPTERS.push({
  id: 'ch4',
  number: 4,
  title: 'Diagramme de Séquence',
  duration: '2 h 30',
  tag: 'Interactions Dynamiques',
  description: 'Décrire la chronologie des interactions entre acteurs et objets : lignes de vie, périodes d’activité, messages synchrones, asynchrones, retour, réflexifs, création/destruction et fragments combinés (alt, opt, loop, par, ref, break).',
  topics: [
    {
      id: 'ch4-lignes-vie',
      title: 'Rôle, cadre d’interaction et lignes de vie',
      modelId: 'ch4-seq-intro',
      content: `## L’essentiel

- Complémentaire au diagramme de CU (*QUOI*) et au diagramme de classes (*QUI*), le **diagramme de séquence** précise **COMMENT** les objets et les acteurs échangent des messages dans l’**ordre chronologique** (le temps s’écoule **de haut en bas**).
- Chaque cas d’utilisation (ou scénario d’un CU) se traduit par un ou plusieurs diagrammes de séquence encadrés par un cartouche \`sd NomInteraction\`.
- Une **ligne de vie** représente un participant (acteur ou instance d’objet) avec une étiquette de syntaxe obligatoire : **\`[nomInstance] : [NomClasse]\`** (les deux points \`:\` sont obligatoires ; au moins un des deux noms est renseigné ; ex. \`e : Etudiant\` ou \`: Systeme\`).
- Pour une collection d’objets, on utilise un sélecteur entre crochets : \`objets[2] : Produit\`.

## Exemple : De la classe aux messages chronologiques

:::diagram
type: sequence
title: Chronologie simple, Demande de prix
actor Client "cl : Client"
participant Commercial "cm : Commercial"
participant Produit "p : Produit"

Client -> Commercial : demanderPrix(ref)
Commercial -> Produit : getPrixBase()
Produit --> Commercial : prix
Commercial --> Client : offre(prix)
:::

:::exam À retenir pour l’examen
Ne confondez pas une **classe** (concept statique) et une **ligne de vie** (une instance qui participe au scénario). Écrivez toujours \`nom : Classe\` (ou \`: Classe\`) dans l’en-tête de chaque ligne de vie.
:::

:::source Support officiel · Chapitre 4 : Lignes de vie (Diapo 10)
- assets/uml/cours/ch4-p10-lignes-vie.webp | Diapo 10 : Représentation d’une ligne de vie (participant)
:::`,
      sampleUml: `type: sequence
title: Scénario nominal, Consultation produit
actor Client "c : Client"
participant IHM ": InterfaceWeb"
participant Catalogue "cat : Catalogue"

Client -> IHM : rechercher("UML")
IHM -> Catalogue : chercherLivres("UML")
Catalogue --> IHM : listeLivres
IHM --> Client : afficherResultats(listeLivres)`
    },
    {
      id: 'ch4-messages',
      title: 'Types de messages, périodes d’activité, création et destruction',
      modelId: 'ch4-seq-messages',
      content: `## L’essentiel

- La réception d’un message active une **période d’activité** (bande rectangulaire sur la ligne de vie) pendant laquelle l’objet traite l’appel.
- Syntaxe d’un appel de méthode : \`nomMessage(param1, param2)\` ; retour : \`cible = nomMessage(...) : valeurRetour\`.
- Un message peut **créer** un objet (\`«create»\`, flèche pointant sur l’en-tête de la ligne de vie) ou le **détruire** (\`«destroy»\`, matérialisé par une **croix ×** terminant la ligne de vie). Un objet créé puis détruit dans le même scénario est dit **transitoire** (\`«transient»\`).

## Les principaux types de messages

| Type de message | Flèche UML | Comportement de l’émetteur | Correspondance OO |
|---|---|---|---|
| **Synchrone** | Trait plein + pointe **pleine** (\`->\`) | **Bloqué** jusqu’à réception du retour | Appel de méthode classique |
| **Retour** | Trait **pointillé** + pointe ouverte (\`-->\`) | Rend la main (optionnel) | \`return valeur;\` |
| **Asynchrone** | Trait plein + pointe **ouverte** (\`->>\`) | **Non bloqué**, poursuit son exécution | Signal, événement, multi-threading |
| **Réflexif (récursif)** | Boucle de l’objet vers lui-même | Activité imbriquée dans l’activité | Appel \`this.verifier()\` |
| **Minuté (Timeout)** | Appel avec contrainte de délai | Bloqué au maximum pendant la durée spécifiée | Expiration de porte / délai réseau |

## Exemple : Réflexif, création et destruction de session

:::diagram
type: sequence
title: Message réflexif, création et destruction d'objet
actor User "u : Utilisateur"
participant Auth ": ServiceAuth"
participant Session "s : Session"

User -> Auth : connecter(login, mdp)
Auth -> Auth : verifierIdentifiants()
Auth -> Session : «create» Session(u)
Session --> Auth : sessionActive
Auth --> User : connexionOK
User -> Session : deconnecter()
Session --> User : sessionFermee
destroy Session
:::

:::source Support officiel · Chapitre 4 : Messages synchrones, création & destruction (Diapos 19 & 25)
- assets/uml/cours/ch4-p19-msg-sync.webp | Diapo 19 : Message synchrone et période d’activation
- assets/uml/cours/ch4-p25-create-destroy.webp | Diapo 25 : Création et destruction dynamique d’objets
:::`,
      sampleUml: `type: sequence
title: Messages synchrone, asynchrone, réflexif et création
actor Client "c : Client"
participant DAB "dab : DAB"
participant Journal "log : Journal"

Client -> DAB : insererCarte()
DAB -> DAB : verifierValiditeCarte()
DAB ->> Journal : enregistrerAcces()
DAB --> Client : demanderCode()`
    },
    {
      id: 'ch4-fragments',
      title: 'Fragments d’interaction combinés (alt, opt, loop, par, ref, break)',
      modelId: 'ch4-seq-fragments',
      content: `## L’essentiel

- Un **fragment combiné** encadre une sous-séquence par un rectangle muni d’un **pentagone (opérateur)** dans le coin supérieur gauche et de **gardes booléennes \`[condition]\`** pour garder les diagrammes compacts et structurés.
- UML 2 définit **12 opérateurs** ; les **6 essentiels** étudiés en M353 (et évalués en TD3) sont :
  - **\`alt\`** : alternative conditionnelle (\`if ... else if ... else\`), une seule branche exécutée.
  - **\`opt\`** : bloc optionnel (\`if ...\` sans \`else\`), exécuté seulement si la garde est vraie.
  - **\`loop\`** : répétition (\`for\` / \`while\`) avec garde \`(min, max)\` ou condition \`[pour chaque ...]\`.
  - **\`par\`** : exécution **parallèle** de sous-fragments indépendants séparés par une ligne pointillée.
  - **\`ref\`** : **référence** à un autre diagramme de séquence existant (idéal pour modéliser \`«include»\` et \`«extend»\`).
  - **\`break\`** : **interruption**, si la condition est vraie, le bloc s’exécute et le **reste du scénario est abandonné**.

## Exemple : \`loop\`, \`opt\`, \`alt\` et \`ref\`

:::diagram
type: sequence
title: Fragments combinés, Vérification et retrait
actor Client "c : Client"
participant DAB "dab : DAB"
participant Banque ": Banque"

Client -> DAB : insererCarte()
ref "Authentification client"
alt [solde >= montant]
  DAB -> Banque : debiter(montant)
  Banque --> DAB : accord
  opt [ticket demande]
    DAB --> Client : delivrerTicket()
  end
  DAB --> Client : delivrerBillets()
else [solde insuffisant]
  DAB --> Client : afficherRefus()
end
:::

:::exam À retenir pour l’examen
- **\`opt\` vs \`alt\`** : utilisez \`opt\` s’il n’y a **qu’une seule branche conditionnelle** (pas de \`else\`) ; utilisez \`alt\` dès qu’il y a **au moins deux alternatives**.
- **\`break\`** sert pour les scénarios d’erreur / arrêt prématuré (ex. *étudiant suspendu* dans TD3 Exo 3).
- **\`ref\`** évite de recopier un sous-scénario déjà modélisé ailleurs (ex. *Vérifier retard*, *Résolution polynomiale*).
:::

:::source Support officiel · Chapitre 4 : Fragments combinés alt & loop (Diapos 31 & 34 + TD3)
- assets/uml/cours/ch4-p31-alt.webp | Diapo 31 : Opérateur combiné «alt» (alternative conditionnelle)
- assets/uml/cours/ch4-p34-loop.webp | Diapo 34 : Opérateur combiné «loop» (répétition)
- assets/uml/tds/td3-corr.webp | TD 3 Officiel (Corrigé) : Diagramme de séquence UML
:::`,
      sampleUml: `type: sequence
title: Fragments loop, opt et break
participant App ": Application"
participant Etudiant "e : Etudiant"
participant Pret "p : Pret"

App -> Etudiant : getPrets()
Etudiant --> App : listePrets
loop [pour chaque pret p]
  App -> Pret : dateRetourDepassee()
  Pret --> App : enRetard
  opt [enRetard == true]
    App -> Etudiant : setStatut("suspendu")
    Etudiant --> App : ok
  end
end`
    }
  ]
});
