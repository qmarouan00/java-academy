window.UML_CHAPTERS = window.UML_CHAPTERS || [];
window.UML_CHAPTERS.push({
  id: 'ch6',
  number: 6,
  title: 'Diagramme d’Activités',
  duration: '2 h 00',
  tag: 'Processus & Flots',
  description: 'Modéliser le déroulement d’un processus métier, d’un cas d’utilisation ou d’un algorithme : actions, nœuds de contrôle (décision, fusion, bifurcation fork, union join, fin de flot), flots d’objets, pins, tampons/data stores, partitions (swimlanes) et exceptions.',
  topics: [
    {
      id: 'ch6-actions-controle',
      title: 'Activités vs états-transitions et les 7 nœuds de contrôle',
      modelId: 'ch6-commande-act',
      content: `## L’essentiel

- **États-transitions vs Activités** : le diagramme d’états-transitions suit l’évolution d’**un seul objet** au fil des événements, alors que le **diagramme d’activités** décrit un **enchaînement d’opérations** (algorithme, méthode, scénario de CU ou processus métier multi-acteurs).
- Une **action** est le plus petit traitement atomique (appel d’opération, envoi de signal, création/destruction d’objet) ; une **activité** regroupe plusieurs actions enchaînées par des transitions automatiques (**flot de contrôle**).

## Les 7 nœuds de contrôle UML 2

| Nœud de contrôle | Symbole | Rôle précis |
|---|---|---|
| **Nœud initial** | ● | Démarre le flot d’exécution (0 entrée, 1 sortie). |
| **Fin d’activité** | ◎ | **Arrête toute l’activité** et abandonne les autres flots actifs. |
| **Fin de flot** | ⊗ | Termine **uniquement le flot courant** sans affecter les flots parallèles. |
| **Décision** | ◇ (1 entrée, n sorties) | Aiguillage conditionnel avec gardes \`[cond]\` et \`[else]\`. |
| **Fusion (*merge*)** | ◇ (n entrées, 1 sortie) | Regroupe des branches alternatives (**sans** synchronisation). |
| **Bifurcation (*fork*)** | Barre ▬ (1 entrée, n sorties) | Lance plusieurs activités **en parallèle**. |
| **Union (*join*)** | Barre ▬ (n entrées, 1 sortie) | **Synchronise** des flots parallèles : la sortie ne part que lorsque **toutes** les entrées sont arrivées. |

## Exemple : Traitement parallèle d’une commande

:::diagram
type: activity
title: Traitement de commande, Décision, Fork et Join
start
action saisir "Saisir commande" [accent]
decision stock "Stock disponible ?"
fork f1
action facturer "Établir facture" [green]
action preparer "Préparer colis" [green]
join j1
action livrer "Expédier commande"
action annuler "Notifier rupture" [red]
end

start -> saisir
saisir -> stock
stock -> f1 : [oui]
stock -> annuler : [else]
f1 -> facturer
f1 -> preparer
facturer -> j1
preparer -> j1
j1 -> livrer
livrer -> end
annuler -> end
:::

:::piege Piège classique, Fusion (◇) vs Union (▬)
Ne jamais remplacer une **fusion** (branches \`if / else\` mutuellement exclusives) par une barre d’**union (\`join\`)** : si une seule branche arrive sur un \`join\`, l’activité reste bloquée indéfiniment ! Inversement, un \`fork\` s’apparie toujours avec un \`join\` pour synchroniser le parallélisme.
:::

:::source Support officiel · Chapitre 6 : Décision & Synchronisation Join (Diapos 19 & 22)
- assets/uml/cours/ch6-p19-decision.webp | Diapo 19 : Nœud de décision et gardes sur les flots sortants
- assets/uml/cours/ch6-p22-join.webp | Diapo 22 : Nœud d’union (join) pour synchroniser des flots concurrents
:::`,
      sampleUml: `type: activity
title: Emprunt d'un livre (fork + join)
start
action verif "Vérifier droits d'emprunt" [accent]
decision ok "Autorisé ?"
fork f1
action imprimer "Imprimer fiche d'emprunt"
action afficher "Afficher date de retour"
join j1
action sauver "Sauvegarder emprunt" [green]
flowend fe1
end

start -> verif
verif -> ok
ok -> f1 : [oui]
ok -> fe1 : [else]
f1 -> imprimer
f1 -> afficher
imprimer -> j1
afficher -> j1
j1 -> sauver
sauver -> end`
    },
    {
      id: 'ch6-objets-buffers',
      title: 'Flots d’objets, pins, nœud tampon central et data store',
      modelId: 'ch6-objets-flot',
      content: `## L’essentiel

- Pour modéliser non seulement l’ordre d’exécution (**flot de contrôle**) mais aussi les **données échangées** entre actions (**flot d’objets**), UML propose :
  - **Pins d’entrée / sortie** : petits carrés typés collés à la bordure d’une action (arguments et valeur de retour, passés par copie).
  - **Nœud d’objet** : rectangle typé pouvant porter un invariant d’état entre crochets (ex. \`Commande [validée]\`, \`Archive [compressée]\`).
  - **Nœud tampon central (\`«centralBuffer»\`)** : buffer temporaire regroupant des objets issus de plusieurs sources avant traitement ; un objet consommé en sortie **disparaît** du tampon.
  - **Nœud de stockage de données (\`«data store»\`)** : stockage **persistant** ; lire un objet en sortie le **duplique** sans l’effacer, et réécrire une donnée existante l’écrase.

## Exemple : Flot d’objets, tampon central et stockage persistant

:::diagram
type: activity
title: Flot d'objets, Centralisation et persistance des commandes
start
action web "Commande Web"
action tel "Commande Téléphone"
buffer buf "Commandes en attente" [amber]
action traiter "Traiter commande" [accent]
datastore db "Base Commandes" [green]
end

start -> web
start -> tel
web -> buf
tel -> buf
buf -> traiter
traiter -> db : enregistrement persistant
db -> end
:::

:::exam À retenir pour l’examen
Différence exacte entre **\`«centralBuffer»\`** et **\`«data store»\`** :
- Dans un **\`«centralBuffer»\`**, la lecture **consomme** la donnée (file d’attente temporaire).
- Dans un **\`«data store»\`**, la lecture **copie** la donnée qui reste stockée durablement (base de données / fichier persistant).
:::

:::source Support officiel · Chapitre 6 : Flots d’objets (Diapo 28)
- assets/uml/cours/ch6-p28-flots-objets.webp | Diapo 28 : Exemple de flot d’objets (emprunt d’un livre)
:::`,
      sampleUml: `type: activity
title: Chaînage tar -> gzip (flot d'objets avec états)
start
action archiver "Exécuter tar" [accent]
object tarFile "Archive [non compressée]" [amber]
action compresser "Exécuter gzip" [green]
object gzFile "Archive [compressée]" [amber]
end

start -> archiver
archiver -> tarFile
tarFile -> compresser
compresser -> gzFile
gzFile -> end`
    },
    {
      id: 'ch6-partitions-exceptions',
      title: 'Partitions (swimlanes) et gestion des exceptions',
      modelId: 'ch6-swimlanes',
      content: `## L’essentiel

- Les **partitions (*swimlanes* / couloirs d’activité)** découpent le diagramme en colonnes (ou lignes) indiquant **quel acteur, service ou classe** est responsable de chaque action.
- Chaque nœud d’action appartient à **une et une seule partition**, et les transitions traversent librement les frontières entre partitions.
- **Exceptions** : une action peut lever une exception (pin de sortie avec triangle) capturée par un **gestionnaire d’exception** relié par un **arc en zigzag (\`~>\`)**. Les exceptions étant des classes, l’héritage s’y applique (un gestionnaire qui capture une classe mère capture ses sous-classes) (voir aussi [Java Avancé) Exceptions](java.html#ch3-exceptions).

## Exemple : Traitement d’une commande partitionné (3 couloirs)

:::diagram
type: activity
title: Partitions (Swimlanes), Traitement d'une commande
lane client "Client"
  start
  action passer "Passer commande" [accent]
  action recevoir "Recevoir colis" [green]
  end
lane commercial "Service Commercial"
  action valider "Valider commande"
  action facturer "Émettre facture"
lane entrepot "Entrepôt"
  action preparer "Préparer expédition"
  action expedier "Expédier"

start -> passer
passer -> valider
valider -> preparer
valider -> facturer
preparer -> expedier
expedier -> recevoir
recevoir -> end
:::

## Gestionnaire d’exception (exemple \`DivisionParZero\`)

:::diagram
type: activity
title: Protection d'une activité par gestionnaire d'exception
start
action calc "Calculer a / b" [accent]
exception handler "Traiter DivisionParZero" [red]
action afficher "Afficher résultat" [green]
end

start -> calc
calc -> afficher : [b != 0]
calc ~> handler : DivisionParZero
handler -> afficher
afficher -> end
:::

:::source Support officiel · Chapitre 6 : Partitions Swimlanes & TP3–TP5 (Diapo 31 + TP3–TP5)
- assets/uml/cours/ch6-p31-swimlanes.webp | Diapo 31 : Partitions (couloirs d’activité / swimlanes)
- assets/uml/tds/tp345-enonce.webp | TP 3, 4 & 5 Officiels : Modélisation dynamique (Séquence, États, Activités)
:::`,
      sampleUml: `type: activity
title: Processus partitionné avec exception
lane user "Utilisateur"
  start
  action saisir "Saisir données" [accent]
  end
lane sys "Système"
  action traiter "Exécuter calcul"
  exception err "Gérer ErreurCalcul" [red]
  action publier "Afficher résultat" [green]

start -> saisir
saisir -> traiter
traiter -> publier
traiter ~> err : ErreurCalcul
err -> publier
publier -> end`
    }
  ]
});
