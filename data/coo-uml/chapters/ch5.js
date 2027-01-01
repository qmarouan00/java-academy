window.UML_CHAPTERS = window.UML_CHAPTERS || [];
window.UML_CHAPTERS.push({
  id: 'ch5',
  number: 5,
  title: 'Diagramme d’États-Transitions',
  duration: '2 h 30',
  tag: 'Automates & Cycle de Vie',
  description: 'Modéliser le cycle de vie d’un objet d’une classe : états, 4 types d’événements, transitions déclencheur [garde] / effet, actions vs activités, transitions internes (entry/do/exit), points de décision/jonction, états composites et état historique H.',
  topics: [
    {
      id: 'ch5-etats-evenements',
      title: 'États, les 4 types d’événements et transitions avec gardes',
      modelId: 'ch5-livre-etats',
      content: `## L’essentiel

- Un **diagramme d’états-transitions** est propre à **une classe donnée** : c’est un **automate à états finis** décrivant les états possibles d’un objet, les événements qui provoquent ses changements d’état et les actions exécutées.
- **État** (rectangle à coins arrondis, nom unique) : situation stable durant laquelle l’objet attend un événement ou exécute une activité.
  - **État initial** (disque plein ●) : obligatoire et unique (correspond au constructeur).
  - **État final** (cercle pointé ◎) : optionnel et potentiellement multiple (destruction / fin du cycle).
- Syntaxe complète d’une transition : **\`déclencheur [garde] / effet\`** (chaque partie est facultative ; sans déclencheur, la transition est **automatique** dès la fin de l’activité \`do\` de l’état source).

## Les 4 types d’événements UML

| Type | Syntaxe | Exemple du cours |
|---|---|---|
| **1. Signal** *(asynchrone)* | \`NomSignal\` | Réception de \`paiementRecu\` envoyé par la banque |
| **2. Appel** *(call event, synchrone)* | \`nomOp(p1 : T1, …)\` | \`emprunt(num, date)\`, \`retour(num, date)\` |
| **3. Changement** *(change event)* | \`when(exprBool)\` | \`when(stock == 0)\` sur un objet \`Produit\` |
| **4. Temporel** *(time event)* | \`after(durée)\` ou \`when(date = …)\` | \`after(2 min)\` sur une lampe à minuterie |

## Exemple : Cycle de vie d’un objet \`Livre\`

:::diagram
type: state
dir: LR
title: Automate à états finis, Objet Livre
state Disponible "Disponible" [green]
  initial: true
state Emprunte "Emprunté" [amber]
state EnReparation "En réparation" [red]
decision etatRetour

Disponible -> Emprunte : emprunt() [nbEmp < max]
Emprunte -> etatRetour : retour()
etatRetour -> Disponible : [etat == correct]
etatRetour -> EnReparation : [else]
EnReparation -> Disponible : reparationTerminee()
:::

:::piege Piège classique, Transition réflexive vs transition interne
Une **transition propre** (flèche externe d’un état vers lui-même) fait **quitter puis réintégrer** l’état : elle exécute donc \`exit/\` puis \`entry/\` ! Une **transition interne** (\`on evt / action\` écrite dans le compartiment interne) **ne change pas d’état** et ne déclenche ni \`exit/\` ni \`entry/\`.
:::

:::source Support officiel · Chapitre 5 : Les 4 types d’événements (Diapo 16)
- assets/uml/cours/ch5-p16-evenements.webp | Diapo 16 : Les 4 types d’événements UML (signal, appel, changement, temporel)
:::`,
      sampleUml: `type: state
dir: LR
title: Lampe à minuterie (événement temporel)
state Eteinte "Éteinte" [muted]
  initial: true
state Allumee "Allumée" [amber]

Eteinte -> Allumee : appuyerBouton()
Allumee -> Allumee : appuyerBouton() / reinitTimer()
Allumee -> Eteinte : after(2 min)`
    },
    {
      id: 'ch5-actions-activites',
      title: 'Actions vs activités et transitions internes (entry / do / exit)',
      modelId: 'ch5-interne-commande',
      content: `## L’essentiel

- **Action** : opération **instantanée et atomique** (affectation, incrémentation, appel bref, envoi de signal). Elle ne peut pas être interrompue.
- **Activité (\`do / …\`)** : traitement **durable** (suite d’actions) qui démarre à l’entrée dans l’état, s’exécute tant que l’objet reste dans l’état et **peut être interrompue** par une transition sortante.
- Les **5 mots-clés** des transitions internes dans le compartiment inférieur d’un état :
  - **\`entry / action\`** : exécutée à chaque entrée dans l’état.
  - **\`exit / action\`** : exécutée à chaque sortie de l’état.
  - **\`do / activité\`** : activité continue dans l’état (sa fin déclenche une transition automatique sans événement).
  - **\`on evt [garde] / action\`** : réaction interne sans quitter l’état.
  - **\`include / sous-automate\`** : invoque un sous-diagramme d’états-transitions.

## Les 6 points d’attache d’une opération

:::diagram
type: state
dir: LR
title: Transitions internes, État En cours de paiement
state Cree "Créée" [muted]
  initial: true
state Paiement "En cours de paiement" [accent]
  entry / verifierPanier()
  do / attendreValidationBanque()
  on annuler / journaliserTentative()
  exit / libererVerrou()
state Validee "Validée" [green]
  final: true

Cree -> Paiement : validerPanier() / calculerTotal()
Paiement -> Validee : paiementAccepte() / emettreFacture()
:::

:::exam À retenir pour l’examen
Ordre d’exécution exact lors d’un passage \`État1 → État2\` par une transition \`evt / actionT\` :
1. Interruption de \`do/\` de \`État1\` (si en cours) → 2. \`exit/\` de \`État1\` → 3. \`actionT\` sur la transition → 4. \`entry/\` de \`État2\` → 5. Démarrage de \`do/\` de \`État2\`.
:::

:::source Support officiel · Chapitre 5 : Actions, activités & Exemple Panier (Diapos 25 & 31)
- assets/uml/cours/ch5-p25-actions.webp | Diapo 25 : Les 6 façons d’associer une action/activité (entry/do/exit/on)
- assets/uml/cours/ch5-p31-panier.webp | Diapo 31 : Exemple complet : cycle de vie de l’objet Panier
:::`,
      sampleUml: `type: state
dir: LR
title: Panier e-commerce avec entry/do/exit
state Vide "Panier vide" [muted]
  initial: true
state Rempli "Panier actif" [accent]
  entry / calculerSousTotal()
  on ajouterArticle / majTotal()
  on retirerArticle / majTotal()
state Commande "Commandé" [green]
  final: true

Vide -> Rempli : ajouterArticle()
Rempli -> Vide : vider()
Rempli -> Commande : valider() [total > 0]`
    },
    {
      id: 'ch5-composites-historique',
      title: 'Points de choix, états composites (séquentiels/concurrents) et historique H',
      modelId: 'ch5-lave-linge',
      content: `## L’essentiel

- **Point de jonction** (cercle plein ●) : regroupe des segments de transitions pour améliorer la lisibilité.
- **Point de décision** (losange ◇) : choisit entre plusieurs branches exclusives selon des gardes (\`[else]\` recommandé pour garantir la complétude).
- **État composite (super-état)** : englobe des **sous-états imbriqués** :
  - **Séquentiel** (1 seule région) : un seul sous-état actif à la fois.
  - **Concurrent / Orthogonal** (plusieurs régions séparées par des pointillés) : un sous-état actif **simultanément dans chaque région** ; l’état composite se termine lorsque **toutes** ses régions atteignent leur état final.
- **Ordre de traversée d’états imbriqués** : à la **sortie**, on exécute \`exit/\` du **plus interne vers le plus externe** ; à l’**entrée**, on exécute \`entry/\` du **plus externe vers le plus interne**.
- **État historique (\`H\`)** : pseudo-état qui mémorise le **dernier sous-état actif** d’un état composite afin d’y revenir après une interruption (ex. pause / reprise d’un lave-linge ou changement de mode sur une montre digitale).

## Exemple : État composite avec mémoire historique \`H\` (Machine à laver)

:::diagram
type: state
dir: LR
title: État composite En marche + État historique H
composite Marche "En marche" [accent]
  state Lavage "Lavage"
    initial: true
  state Rincage "Rinçage"
  state Essorage "Essorage"
  history H "H" [amber]
end
state Pause "En pause / Coupure" [red]
state Fin "Terminé" [green]
  final: true

Lavage -> Rincage : finLavage
Rincage -> Essorage : finRincage
Essorage -> Fin : finEssorage
Lavage -> Pause : pause()
Rincage -> Pause : pause()
Pause -> H : reprendre()
:::

:::exam À retenir pour l’examen
- **Démarche de construction** : (1) repérer les classes à comportement temporel significatif → (2) lister leurs états → (3) identifier événements et gardes → (4) tracer l’automate → (5) simplifier avec points de décision et états composites.
- Vérifiez toujours qu’aucun état (sauf initial/final) n’est un cul-de-sac : chaque état intermédiaire doit avoir au moins une transition entrante et une transition sortante.
:::

:::source Support officiel · Chapitre 5 : États composites & TD4 (Diapo 46 + TD4)
- assets/uml/cours/ch5-p46-composite.webp | Diapo 46 : État composite concurrent (régions orthogonales)
- assets/uml/tds/td4-enonce.webp | TD 4 Officiel : Diagrammes d’états-transitions & activités
:::`,
      sampleUml: `type: state
dir: LR
title: Vidéoprojecteur (états composites)
state Eteint "Éteint" [muted]
  initial: true
composite Actif "Allumé" [accent]
  state Chauffe "Préchauffage"
  state Proj "Projection" [green]
  state Refroid "Refroidissement" [amber]
end

Eteint -> Chauffe : allumer()
Chauffe -> Proj : after(30s)
Proj -> Refroid : eteindre()
Refroid -> Eteint : after(60s)`
    }
  ]
});
