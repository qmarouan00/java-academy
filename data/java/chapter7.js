window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch7',
  number: 7,
  title: 'Introduction aux IHM (GUI)',
  duration: '2 h 30',
  description: 'Comprendre le rôle des interfaces graphiques (GUI), le passage de la programmation séquentielle à la programmation événementielle, le patron MVC et le comparatif des quatre grandes API Java : AWT, Swing, JavaFX et SWT.',
  topics: [
    {
      id: 'ch7-introduction-ihm',
      title: 'Qu’est-ce qu’une IHM (GUI) ? Rôle et architecture',
      content: `## L'essentiel

- Une **IHM** (*Interface Homme-Machine*) ou **GUI** (*Graphical User Interface*) est la couche qui permet à l’utilisateur d’interagir visuellement avec un programme (fenêtres, menus, boutons, formulaires, tableaux).
- Une IHM est complexe (rendu graphique, souris, clavier, redimensionnement) : les **bibliothèques graphiques** (AWT, Swing, JavaFX, SWT) prennent en charge cette complexité technique.
- Le développeur se concentre sur deux axes séparés : la **présentation** (composants graphiques) et le **fond du programme** (les traitements métier et l’accès aux données).
- Dans le projet fil rouge **Gestion Universitaire** (FS Tétouan), on passe d’une interface textuelle à menus \`switch\` (TD3/TD4) à une interface graphique complète reliée à \`DBFSTetouan\` (TD5).

:::analogie En mots simples : le guichet et l’arrière-boutique
Pensez à une banque : le **guichet** (l’IHM / GUI) sert uniquement à recevoir le client, lire son formulaire et afficher son reçu. L’**arrière-boutique** (le fond du programme / métier) vérifie le solde et met à jour les comptes. Si vous rénovez le guichet (passer de la console à Swing puis JavaFX), l’arrière-boutique ne change pas d’une ligne.
:::

## Pourquoi passer du mode console à une GUI ?

En TD3 et TD4, l’application *Gestion Universitaire* interagit avec l’utilisateur par la console (\`Scanner\` + menu \`switch\`). Ce mode est rapide à prototyper, mais impose un parcours strictement linéaire : l’utilisateur doit saisir des identifiants techniques (ex. \`idDepartement\`) et recommencer la saisie en cas d’erreur.

Avec une **GUI**, l’utilisateur dispose d’une vue globale et peut déclencher les actions dans l’ordre qu’il souhaite :

| Critère | Interface console (TD3–TD4) | Interface graphique GUI (TD5) |
|---|---|---|
| Interaction | Texte séquentiel (\`Scanner\`, \`System.out\`) | Visuelle et directe (clic, liste déroulante, tableau) |
| Clés étrangères | Saisie manuelle d’un ID (\`fkDepartement\`) | Sélection par libellé lisible (\`JComboBox\`) |
| Retour visuel | Lignes imprimées dans le terminal | Tableau (\`JTable\`/\`TableView\`), boîtes de dialogue |
| Contrôle de saisie | Validation après pression sur Entrée | Filtrage temps réel, champs dédiés (\`JPasswordField\`, \`JSpinner\`) |

## Séparer la présentation du traitement métier

\`\`\`diagram
dir: TB
node gui "Interface graphique (GUI)" [accent]
  sub: Cadres, menus, boutons, champs de saisie, tableaux
node metier "Fond du programme (Métier)" [green]
  sub: Règles de validation, calculs, accès BD (DBFSTetouan)

gui -> metier : appels métier (indépendants de l'écran)
\`\`\`

L’un des objectifs majeurs de l’Élément 3 est de **ne pas mélanger** l’affichage graphique et la logique métier. Ainsi, la même couche métier (\`Etudiant\`, \`Professeur\`, \`ProfesseurDAO\`) peut être pilotée par une interface console (TD3), puis Swing (TD5), puis JavaFX sans réécrire les requêtes SQL.

:::exam À retenir pour l’examen
Savoir définir une **GUI** et expliquer les deux responsabilités du programmeur : concevoir l’agencement des **éléments graphiques** (cadre, menus, boutons) tout en isolant le **fond du programme** (traitements métier et persistance).
:::

:::astuce Bon réflexe de conception
Si vous devez remplacer \`System.out.println\` par un \`JLabel\` ou un \`TableView\`, vos méthodes métier ne doivent pas afficher directement à l’écran : elles **retournent des objets ou des listes** que l’interface se charge d’afficher.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 7, *Introduction aux IHM*, slides 1–6 & TD5 (*Gestion Universitaire*).
- [Oracle Java Tutorials : Trail: Creating a GUI With Swing](https://docs.oracle.com/javase/tutorial/uiswing/)
:::`,
      examples: [
        {
          id: 'ch7-ihm-decouplage',
          title: 'Découplage logique métier et interface (console vs vue graphique)',
          code: `import java.util.*;

public class Main {
    record Departement(int id, String nom) {
        @Override public String toString() { return nom; }
    }

    // Fond du programme (métier) : aucune dépendance vers console ou Swing
    static class ServiceDepartement {
        private final List<Departement> donnees = new ArrayList<>();
        private int seq = 1;

        Departement ajouter(String nom) {
            if (nom == null || nom.isBlank()) throw new IllegalArgumentException("Nom obligatoire");
            Departement d = new Departement(seq++, nom.trim());
            donnees.add(d);
            return d;
        }
        List<Departement> lister() { return Collections.unmodifiableList(donnees); }
    }

    interface VueDepartement {
        void afficherListe(List<Departement> liste);
    }

    // Interface 1 : rendu console (style TD3)
    static class VueConsole implements VueDepartement {
        @Override public void afficherListe(List<Departement> liste) {
            System.out.println("[Console] Départements :");
            for (Departement d : liste) System.out.println("  " + d.id() + " - " + d.nom());
        }
    }

    // Interface 2 : simulation d'un composant graphique JComboBox / JTable (style TD5)
    static class VueGraphiqueSimulee implements VueDepartement {
        @Override public void afficherListe(List<Departement> liste) {
            System.out.println("[GUI] JComboBox<Departement> chargé : " + liste);
        }
    }

    public static void main(String[] args) {
        ServiceDepartement metier = new ServiceDepartement();
        metier.ajouter("Informatique");
        metier.ajouter("Mathématiques");

        new VueConsole().afficherListe(metier.lister());
        new VueGraphiqueSimulee().afficherListe(metier.lister());
    }
}
`,
          expected: `[Console] Départements :
  1 - Informatique
  2 - Mathématiques
[GUI] JComboBox<Departement> chargé : [Informatique, Mathématiques]
`,
          note: 'Le même `ServiceDepartement` alimente sans modification une vue console (TD3) et une vue graphique (TD5) grâce au découplage présentation / métier.'
        }
      ]
    },
    {
      id: 'ch7-programmation-evenementielle',
      title: 'Programmation séquentielle vs programmation événementielle',
      content: `## L'essentiel

- En **programmation séquentielle**, le programme dicte l’ordre des étapes du début à la fin (\`main\` → lecture → calcul → affichage → fin).
- En **programmation événementielle**, le programme attend des **signaux externes** (clic souris, frappe clavier, sélection dans une liste) traités par une **boucle d’événements** (*event loop*).
- Les trois acteurs clés sont : la **source** (ex. \`JButton\`), l’**événement** (ex. \`ActionEvent\`) et l’**écouteur** (*listener*, ex. \`ActionListener\`).
- Les interfaces Java exécutent tous les événements sur un fil d’exécution dédié (**EDT** en Swing, **JavaFX Application Thread** en JavaFX) : il ne faut jamais y exécuter un traitement bloquant.

:::analogie En mots simples : la boîte aux lettres et le facteur unique
Imaginez un **guichetier unique** (le thread UI / EDT) devant une file d’attente (file FIFO). Chaque clic de souris ou touche clavier dépose un ticket dans la file. Le guichetier traite les tickets **un par un, très vite**. Si un ticket lui demande un calcul de 5 secondes (une requête SQL lente), toute la file se bloque et la fenêtre se fige : c’est pour cela qu’on confie les tâches longues à un collègue en arrière-plan (\`SwingWorker\` ou \`Task\`).
:::

## Deux paradigmes de contrôle

\`\`\`diagram
dir: LR
node init "Initialiser GUI" [accent]
  pos: 0,0
node loop "Boucle d'événements" [amber]
  sub: File FIFO d'événements
  pos: 1,0
node user "Clic, touche, souris" [muted]
  pos: 2,0
node listener "Notifier le Listener" [green]
  sub: ActionListener / EventHandler
  pos: 1,1

init -> loop
user -> loop : événement
loop -> listener : dispatch
\`\`\`

Dans un programme console classique, l’application s’arrête à la fin de \`main()\`. Dans une application GUI, \`main()\` crée les fenêtres, enregistre les écouteurs (*listeners*) puis rend la main à la boucle d’événements qui reste active tant que l’utilisateur n’a pas fermé la fenêtre.

### Mécanisme d’envoi de signaux

1. **Enregistrement** : on attache un écouteur à un composant source (\`btnAjouter.addActionListener(...)\`).
2. **Déclenchement** : l’utilisateur clique sur le bouton ; l’OS puis la bibliothèque GUI créent un objet événement (\`ActionEvent\`) déposé dans la file d’événements.
3. **Distribution (*dispatch*)** : la boucle d’événements dépile l’événement et invoque la méthode de rappel (*callback*, ex. \`actionPerformed\`) de chaque écouteur abonné.

| Aspect | Séquentielle | Événementielle |
|---|---|---|
| Qui décide de l’ordre ? | Le code (\`main\`, boucles, \`switch\`) | L’utilisateur (ou le système) |
| Fin du programme | À la dernière instruction de \`main\` | Sur événement de fermeture (\`EXIT_ON_CLOSE\`) |
| Inversion de contrôle | Non : le programme appelle les fonctions d’entrée | Oui : le framework appelle nos *callbacks* |

:::piege Ne jamais bloquer le thread d’événements
Si un écouteur de bouton lance une requête MySQL lente ou un \`Thread.sleep()\` directement dans \`actionPerformed()\`, la boucle d’événements est **bloquée** : la fenêtre se fige (*freeze*), ne se redessine plus et ne répond plus aux clics. Les tâches longues doivent être déléguées à un thread de fond (\`SwingWorker\` ou JavaFX \`Task\`).
:::

:::exam Question classique
On demande souvent de comparer la **programmation séquentielle** et la **programmation pilotée par une boucle d’événements** : citez l’inversion de contrôle, la file d’événements, le rôle des signaux externes et le trio *Source / Événement / Listener*.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 7, *Programmation événementielle*, slides 7–10.
- [Oracle : The Event Dispatch Thread (EDT) & Concurrency in Swing](https://docs.oracle.com/javase/tutorial/uiswing/concurrency/dispatch.html)
:::

:::source Support officiel · CH7 Interface graphique GUI (Diapos 6 & 8)
- assets/java/cours/ch7-p06-event.webp | Diapo 6 : Programmation événementielle en Java
- assets/java/cours/ch7-p08-mvc.webp | Diapo 8 : Modèle MVC pour interfaces graphiques
:::`,
      examples: [
        {
          id: 'ch7-event-loop-sim',
          title: 'Simulation d’une boucle d’événements (Source, Event, Listener)',
          code: `import java.util.*;

public class Main {
    record UiEvent(String source, String type, String payload) {}

    @FunctionalInterface
    interface EventListener {
        void onEvent(UiEvent e);
    }

    static class EventLoop {
        private final Queue<UiEvent> queue = new ArrayDeque<>();
        private final Map<String, List<EventListener>> listeners = new LinkedHashMap<>();

        void subscribe(String source, EventListener l) {
            listeners.computeIfAbsent(source, k -> new ArrayList<>()).add(l);
        }

        void post(UiEvent event) { queue.add(event); }

        void runAll() {
            while (!queue.isEmpty()) {
                UiEvent e = queue.poll();
                List<EventListener> abonnes = listeners.getOrDefault(e.source(), List.of());
                for (EventListener l : abonnes) l.onEvent(e);
            }
        }
    }

    public static void main(String[] args) {
        EventLoop edt = new EventLoop();

        edt.subscribe("txtNom", e -> System.out.println("[KeyListener] Saisie dans " + e.source() + " : " + e.payload()));
        edt.subscribe("btnAjouter", e -> System.out.println("[ActionListener] Clic sur " + e.source() + " -> Enregistrement en BD"));
        edt.subscribe("btnQuitter", e -> System.out.println("[WindowListener] Fermeture demandée (" + e.payload() + ")"));

        // Signaux externes déposés dans la file FIFO
        edt.post(new UiEvent("txtNom", "KEY_TYPED", "Abdoun"));
        edt.post(new UiEvent("btnAjouter", "ACTION", "CLICK"));
        edt.post(new UiEvent("btnQuitter", "WINDOW_CLOSING", "EXIT_ON_CLOSE"));

        edt.runAll();
    }
}
`,
          expected: `[KeyListener] Saisie dans txtNom : Abdoun
[ActionListener] Clic sur btnAjouter -> Enregistrement en BD
[WindowListener] Fermeture demandée (EXIT_ON_CLOSE)
`,
          note: 'Cette boucle d’événements FIFO illustre le fonctionnement interne de l’EDT (Swing) et du JavaFX Application Thread : les signaux externes sont dépilés dans l’ordre et distribués aux listeners.'
        }
      ]
    },
    {
      id: 'ch7-modele-mvc-intro',
      title: 'Introduction au patron MVC pour les interfaces graphiques',
      content: `## L'essentiel

- **MVC** (*Modèle – Vue – Contrôleur*) est un **patron de conception architectural** qui organise une application interactive en trois composants distincts.
- **Modèle (*Model*)** : contient les **données** et les **traitements métier** (ex. \`Etudiant\`, \`Professeur\`, \`Produit\`, calculs de moyenne ou de remise).
- **Vue (*View*)** : assure la **représentation des données** et fournit les éléments d’interaction (boutons, champs de texte, labels, tableaux).
- **Contrôleur (*Controller*)** : reçoit les **signaux** (événements utilisateur), orchestre les validations et coordonne les échanges entre la Vue et le Modèle.

:::analogie En mots simples : le restaurant (Salle, Serveur, Cuisine)
- La **Vue** = la **salle et le menu** (ce que le client voit et touche).
- Le **Contrôleur** = le **serveur** (prend la commande, vérifie qu’elle est valide et la transmet à la cuisine).
- Le **Modèle** = la **cuisine et les recettes** (prépare les données et applique les règles métier).
Le client ne rentre jamais dans la cuisine, et le cuisinier ne sert jamais directement en salle.
:::

## Articulation des trois responsabilités

\`\`\`diagram
dir: TB
node user "Utilisateur" [accent]
  pos: 1,0
node ctrl "Contrôleur" [amber]
  pos: 0,1
node vue "Vue" [green]
  pos: 2,1
node model "Modèle" [accent]
  sub: Données + Règles métier
  pos: 1,2

user -> ctrl : 1. Action / Signal
ctrl -> model : 2. Validation & MAJ
model -> vue : 3. Notification / Lecture
vue -> user : 4. Affichage mis à jour
\`\`\`

### Correspondance concrète dans le cours

| Couche MVC | Rôle exact | Exemple *Gestion Universitaire* | Exemple *Gestion de Store* (Exam 2026) |
|---|---|---|---|
| **Modèle** | Données et règles métier | \`Professeur\`, \`Etudiant\`, \`Note\` | \`Produit\`, \`Categorie\` + calcul prix promo |
| **Vue** | Composants graphiques visibles | \`GestionProfesseur\`, \`JTable\`, formulaires | \`txtNom\`, \`spPrix\`, \`slPromo\`, \`cbCat\`, \`jtProduit\` |
| **Contrôleur** | Réaction aux signaux et coordination | Validation des champs, clic « Ajouter », appel DAO | \`addproduct()\`, \`loadproduct()\`, \`importproducts()\` |

### Pourquoi MVC est-il incontournable en Java Desktop ?

1. **Maintenabilité** : modifier l’esthétique d’un formulaire (ex. passer de Swing à JavaFX) ne modifie pas le Modèle.
2. **Testabilité** : les règles métier (calcul de moyenne, vérification note entre 0 et 20) peuvent être testées sans ouvrir de fenêtre graphique.
3. **Vues multiples** : un même Modèle peut être affiché simultanément dans un tableau, un graphique ou un export Excel.

:::exam À retenir (Examen Normale 2026 : Q9)
Quand l’énoncé demande « *Décrivez comment structurer l’application selon le modèle MVC* », détaillez toujours **les trois couches** (Modèle, Vue, Contrôleur) en donnant **les noms exacts des classes/composants du sujet** (par exemple \`Produit\`/\`Categorie\` pour le Modèle, la fenêtre Swing avec \`jtProduit\` pour la Vue, et le contrôleur gérant \`addproduct()\`, \`loadproduct()\` et \`importproducts()\`).
:::

:::piege Erreur fréquente
Ne confondez pas **Modèle** (classes métier et données en mémoire) et **Base de données** : la persistance SQL est assurée par le patron complémentaire **DAO** (étudié au Chapitre 9).
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 7, *Patron MVC* & Examen Normale 2026 (Q9, *StoreDB*).
- [Oracle : Swing Architecture Overview (MVC variant)](https://www.oracle.com/java/technologies/a-swing-architecture.html)
:::`,
      examples: [
        {
          id: 'ch7-mvc-etudiant',
          title: 'Mini-architecture MVC (Modèle, Vue observatrice, Contrôleur)',
          code: `import java.util.*;

public class Main {
    // 1. MODÈLE : données + règle métier + notification des vues
    record Etudiant(String cne, String nom, double moyenne) {}

    static class EtudiantModel {
        private final List<Etudiant> etudiants = new ArrayList<>();
        private final List<Runnable> observateurs = new ArrayList<>();

        void addObserver(Runnable r) { observateurs.add(r); }

        void ajouter(Etudiant e) {
            if (e.moyenne() < 0 || e.moyenne() > 20)
                throw new IllegalArgumentException("Moyenne invalide : " + e.moyenne());
            etudiants.add(e);
            for (Runnable obs : observateurs) obs.run();
        }
        List<Etudiant> getTous() { return Collections.unmodifiableList(etudiants); }
    }

    // 2. VUE : ne contient aucune logique métier, affiche l'état du modèle
    static class EtudiantView {
        private final EtudiantModel model;
        EtudiantView(EtudiantModel model) {
            this.model = model;
            this.model.addObserver(this::rafraichir);
        }
        void rafraichir() {
            System.out.println("[Vue] Tableau mis à jour (" + model.getTous().size() + " ligne(s)) :");
            for (Etudiant e : model.getTous()) {
                System.out.printf("  - %s | %s | %.2f/20%n", e.cne(), e.nom(), e.moyenne());
            }
        }
        void afficherErreur(String msg) { System.out.println("[Vue - Erreur] " + msg); }
    }

    // 3. CONTRÔLEUR : reçoit les signaux utilisateur et coordonne
    static class EtudiantController {
        private final EtudiantModel model;
        private final EtudiantView view;
        EtudiantController(EtudiantModel m, EtudiantView v) { this.model = m; this.view = v; }

        void onClicAjouter(String cne, String nom, double moyenne) {
            try {
                if (cne.isBlank() || nom.isBlank()) throw new IllegalArgumentException("Champs vides");
                model.ajouter(new Etudiant(cne.trim(), nom.trim(), moyenne));
            } catch (IllegalArgumentException ex) {
                view.afficherErreur(ex.getMessage());
            }
        }
    }

    public static void main(String[] args) {
        EtudiantModel model = new EtudiantModel();
        EtudiantView view = new EtudiantView(model);
        EtudiantController ctrl = new EtudiantController(model, view);

        ctrl.onClicAjouter("P13001", "Salma Bennani", 15.5);
        ctrl.onClicAjouter("P13002", "Youssef El Amrani", 24.0);
        ctrl.onClicAjouter("P13003", "Karim Tazi", 13.75);
    }
}
`,
          expected: `[Vue] Tableau mis à jour (1 ligne(s)) :
  - P13001 | Salma Bennani | 15.50/20
[Vue - Erreur] Moyenne invalide : 24.0
[Vue] Tableau mis à jour (2 ligne(s)) :
  - P13001 | Salma Bennani | 15.50/20
  - P13003 | Karim Tazi | 13.75/20
`,
          note: 'Le Modèle notifie automatiquement la Vue dès qu’un étudiant valide est ajouté ; le Contrôleur intercepte l’erreur de validation (`24.0`) et demande à la Vue d’afficher le message.'
        }
      ]
    },
    {
      id: 'ch7-awt-et-swing',
      title: 'API historiques Java : AWT vs Swing',
      content: `## L'essentiel

- **AWT** (*Abstract Window Toolkit*, Java 1.0, \`java.awt.*\`) utilise les **composants natifs de l’OS** (*heavyweight*) : rapide et look natif, mais pauvre en composants et rendu différent selon Windows, macOS ou Linux.
- **Swing** (Java 1.2, \`javax.swing.*\`) dessine tous ses composants **en pur Java** (*lightweight*) : apparence uniforme multi-OS, bibliothèque très riche (\`JTable\`, \`JTree\`, \`JSpinner\`, \`JSlider\`) et **Look & Feel** interchangeable (Metal, Nimbus, Motif, Windows).
- Swing repose sur le socle AWT pour les **Layout Managers** (\`java.awt.BorderLayout\`, \`GridLayout\`, \`FlowLayout\`) et les **événements** (\`java.awt.event.*\`).

:::analogie En mots simples : meubles du commerce vs atelier sur mesure
- **AWT (*heavyweight*)** demande à Windows/Linux/macOS de fournir ses propres boutons : rapide, mais un bouton n’a pas la même taille ni le même style partout.
- **Swing (*lightweight*)** dessine chaque composant lui-même en Java 2D : vous obtenez exactement la même interface partout, avec un catalogue beaucoup plus riche (\`JTable\`, \`JSpinner\`, \`JSlider\`).
:::

## AWT (Abstract Window Toolkit) : Java 1.0

Première bibliothèque graphique standard du JDK, AWT adopte une approche dite **lourde (*heavyweight*)** : chaque composant Java (\`Button\`, \`TextField\`, \`Frame\`) s’appuie sur un composant natif (*peer*) fourni par le système d’exploitation.

- **Avantages** :
  - Intégration native avec l’OS (look & feel authentique).
  - Temps de réponse rapides (affichage délégué au code C/C++ de l’OS).
  - Solide et simple pour de petites démonstrations.
- **Inconvénients** :
  - Rendu visuel divergent d’un OS à l’autre (ex. une liste déroulante s’affiche différemment sous Windows et Linux).
  - Bibliothèque **pauvre** : ne contient que les widgets communs à tous les systèmes.
  - Difficile à personnaliser.

## Swing : Java 1.2

Intégré depuis le JDK 1.2 dans le package \`javax.swing.*\`, Swing adopte l’approche **légère (*lightweight*)** : ce n’est plus l’OS qui pixelise les boutons et tableaux, mais Java lui-même.

\`\`\`diagram
dir: LR
node awt "AWT (heavyweight)" [amber]
  sub: Button Java
  pos: 0,0
node peer "Peer natif OS" [muted]
  sub: Windows / macOS / Linux
  note: rendu différent selon l'OS
  pos: 1,0
node swing "Swing (lightweight)" [green]
  sub: JButton
  pos: 0,1
node j2d "Moteur Java 2D + Look & Feel" [accent]
  sub: Metal, Nimbus, FlatLaf…
  note: rendu identique partout
  pos: 1,1

awt -> peer
swing -> j2d
\`\`\`

- **Avantages** :
  - Très **grand nombre de composants** (\`JTable\`, \`JTree\`, \`JTabbedPane\`, \`JSpinner\`, \`JSlider\`, \`JOptionPane\`).
  - **Portabilité visuelle** : fonctionnement et rendu identiques quel que soit l’OS.
  - **Look & Feel** modifiable dynamiquement (\`Metal\`, \`Nimbus\`, \`Motif\`, \`Windows\`).
  - Compatible avec AWT (événements et gestionnaires de mise en page).
- **Inconvénients** :
  - Interface visuellement vieillissante par défaut.
  - Moins performant que JavaFX pour les animations et graphismes modernes.

:::piege Attention au nom du package Swing !
Le package standard de Swing est **\`javax.swing.*\`** (avec un \`x\`), et non \`java.swing.*\`. Les classes AWT restent dans \`java.awt.*\` et les écouteurs dans \`java.awt.event.*\`. Par convention, les composants Swing commencent par la lettre **\`J\`** (\`JFrame\`, \`JButton\`, \`JLabel\`, \`JTextField\`) pour les distinguer de leurs homologues AWT (\`Frame\`, \`Button\`, \`Label\`, \`TextField\`).
:::

:::exam Comparaison AWT vs Swing
Retenez l’opposition clé : **AWT = natif/lourd/pauvre (JDK 1.0)** vs **Swing = pur Java/léger/riche/Look & Feel (JDK 1.2)**, et le fait qu’une application Swing importe toujours \`java.awt.*\` (layouts, couleurs, polices) et \`java.awt.event.*\` (listeners).
:::`,
      examples: [
        {
          id: 'ch7-awt-swing-sim',
          title: 'Comparaison simulée du rendu AWT (natif) vs Swing (Look & Feel)',
          code: `import java.util.*;

public class Main {
    record Composant(String nom, boolean disponibleEnAwt) {}

    static String rendreAwt(Composant c, String os) {
        if (!c.disponibleEnAwt()) return "NON DISPONIBLE en AWT";
        return switch (os) {
            case "Windows" -> "[Win32-Peer:" + c.nom() + "]";
            case "Linux"   -> "[GTK/X11-Peer:" + c.nom() + "]";
            default        -> "[Cocoa-Peer:" + c.nom() + "]";
        };
    }

    static String rendreSwing(Composant c, String lookAndFeel) {
        return "[Swing:" + lookAndFeel + " -> J" + c.nom() + "]";
    }

    public static void main(String[] args) {
        List<Composant> widgets = List.of(
            new Composant("Button", true),
            new Composant("Table", false),
            new Composant("Slider", false)
        );
        String[] osList = {"Windows", "Linux"};

        System.out.println("=== AWT (heavyweight : dépend de l'OS) ===");
        for (String os : osList) {
            System.out.println("OS = " + os + " :");
            for (Composant c : widgets) {
                System.out.println("  " + c.nom() + " -> " + rendreAwt(c, os));
            }
        }

        System.out.println("=== Swing (lightweight : identique sur tout OS) ===");
        for (String laf : List.of("Metal", "Nimbus")) {
            System.out.println("Look & Feel = " + laf + " :");
            for (Composant c : widgets) {
                System.out.println("  J" + c.nom() + " -> " + rendreSwing(c, laf));
            }
        }
    }
}
`,
          expected: `=== AWT (heavyweight : dépend de l'OS) ===
OS = Windows :
  Button -> [Win32-Peer:Button]
  Table -> NON DISPONIBLE en AWT
  Slider -> NON DISPONIBLE en AWT
OS = Linux :
  Button -> [GTK/X11-Peer:Button]
  Table -> NON DISPONIBLE en AWT
  Slider -> NON DISPONIBLE en AWT
=== Swing (lightweight : identique sur tout OS) ===
Look & Feel = Metal :
  JButton -> [Swing:Metal -> JButton]
  JTable -> [Swing:Metal -> JTable]
  JSlider -> [Swing:Metal -> JSlider]
Look & Feel = Nimbus :
  JButton -> [Swing:Nimbus -> JButton]
  JTable -> [Swing:Nimbus -> JTable]
  JSlider -> [Swing:Nimbus -> JSlider]
`,
          note: 'Illustre pourquoi AWT diverge selon l’OS et manque de composants avancés (`Table`, `Slider`), alors que Swing fournit un rendu uniforme configurable par Look & Feel.'
        }
      ]
    },
    {
      id: 'ch7-javafx-et-swt',
      title: 'API modernes et alternatives : JavaFX vs SWT',
      content: `## L'essentiel

- **JavaFX** (Java 8+, Sun → Oracle → OpenJFX, \`javafx.*\`) est le **successeur moderne** de Swing/AWT : vues déclaratives en **FXML**, outil visuel **Scene Builder**, styles **CSS**, **binding de propriétés**, multimédia/3D. Hors JDK depuis Java 11 (dépendance OpenJFX).
- **SWT** (*Standard Widget Toolkit*, Eclipse Foundation, \`org.eclipse.swt.*\`) utilise des **composants natifs de l’OS** tout en offrant une API riche et très fluide (utilisée par **Eclipse IDE**), au prix de bibliothèques natives par plateforme.
- Le choix entre AWT, Swing, JavaFX et SWT dépend de la portabilité voulue, du niveau graphique attendu et des contraintes de déploiement.

:::analogie En mots simples : choisir son outil graphique
- **AWT** = widgets de base de l’OS (historique, limité).
- **Swing** = widgets 100 % Java, riches et portables (exécutables directement ici dans le Studio grâce à OpenJDK 17 WebAssembly).
- **JavaFX** = approche moderne proche du Web (**FXML** + **CSS** + **Bindings**, nécessite un JDK desktop + OpenJFX).
- **SWT** = widgets natifs haute performance utilisés par Eclipse IDE.
:::

## JavaFX : La technologie graphique moderne

Conçu pour remplacer Swing et AWT, **JavaFX** adopte une philosophie proche du développement Web :

- **Séparation design / logique** : la vue est décrite en **FXML** (format XML généré en *Drag & Drop* avec **Scene Builder**), tandis que le contrôleur Java contient les gestionnaires d’événements.
- **Habillage CSS** : la mise en forme (couleurs, polices, bordures, états \`:hover\`) se règle dans des feuilles de style CSS.
- **Data Binding** : les propriétés observables synchronisent automatiquement les données et les widgets.
- **Richesses multimédia** : animations fluides, accélération matérielle, audio/vidéo, 2D/3D, composant Web (\`WebView\`).
- **Limite** : depuis **Java 11**, JavaFX n’est plus embarqué dans le JDK ; il faut ajouter le SDK OpenJFX ou les dépendances Maven (\`org.openjfx\`).

## SWT (Standard Widget Toolkit) : L’approche Eclipse

Développé par le consortium **Eclipse Foundation** (\`org.eclipse.swt.*\`), **SWT** se distingue par une approche hybride :

- Il utilise directement les **widgets natifs de l’OS** (comme AWT), garantissant un rendu authentique et des **performances excellentes**.
- Contrairement à AWT, SWT propose une palette riche proche de Swing et un look personnalisable.
- **Limite** : chaque système d’exploitation (Windows, Linux, macOS) requiert sa propre bibliothèque native (JNI), ce qui rend la distribution moins portable que Swing ou JavaFX.

## Tableau comparatif des 4 API Java (cours Pr. Abdoun)

| API | Époque | Package principal | Rendu | Avantages clés | Inconvénients | Recommandée pour |
|---|---|---|---|---|---|---|
| **AWT** | Années 1990 (JDK 1.0) | \`java.awt.*\` | Natif OS (*heavyweight*) | Simplicité, rapidité native | Pauvre, rendu variable selon OS | Démonstrations simples |
| **Swing** | Années 2000 (JDK 1.2) | \`javax.swing.*\` | Pur Java (*lightweight*) | Richesse, Look & Feel, inclus dans le JDK | Visuel daté, moins fluide en 3D/animations | Applications desktop classiques |
| **JavaFX** | 2010s+ (Java 8+, OpenJFX) | \`javafx.*\` | Moderne (Scene Graph + CSS) | FXML, Scene Builder, CSS, Binding, 2D/3D | Module externe depuis Java 11, courbe d’apprentissage | Projets modernes |
| **SWT** | Années 2000 (Eclipse) | \`org.eclipse.swt.*\` | Natif performant (JNI) | Intégration OS, très fluide | Dépendances natives par OS, moins portable | IDE (Eclipse) et outils lourds |

:::exam Question tombée à l’Examen Normale 2026 (Q6)
*« Citez les principales caractéristiques de JavaFX et SWT ? Comparez leurs avantages dans le développement d’interfaces graphiques modernes ? »*
Pour obtenir la note maximale : opposez **Scene Graph + FXML + CSS + Binding + portabilité** (JavaFX) à **widgets natifs OS + performances + écosystème Eclipse + dépendances natives** (SWT).
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 7, *Tableau comparatif des 4 API*, slide 18 & Examen Normale 2026 Q6.
- [OpenJFX : Documentation officielle JavaFX](https://openjfx.io/)
- [Eclipse Foundation : SWT (Standard Widget Toolkit)](https://eclipse.dev/eclipse/swt/)
:::

:::source Support officiel · CH7 Interface graphique GUI (Diapo 18)
- assets/java/cours/ch7-p18-comparatif-gui.webp | Diapo 18 : Comparatif AWT, Swing, JavaFX et SWT
:::`,
      examples: [
        {
          id: 'ch7-comparateur-api',
          title: 'Aide au choix entre AWT, Swing, JavaFX et SWT selon les besoins',
          code: `import java.util.*;

public class Main {
    record BesoinProjet(String nom, boolean veutCssFxml, boolean sansDependanceExterne,
                        boolean integrationEclipse, boolean prototypeMinimal) {}

    static String recommanderApi(BesoinProjet b) {
        if (b.integrationEclipse()) return "SWT (natif performant, écosystème Eclipse)";
        if (b.veutCssFxml()) return "JavaFX (moderne : FXML, Scene Builder, CSS, Binding)";
        if (b.prototypeMinimal()) return "AWT (composants natifs bas-niveau, démo rapide)";
        if (b.sansDependanceExterne()) return "Swing (pur Java, riche, intégré au JDK standard)";
        return "JavaFX (choix moderne par défaut)";
    }

    public static void main(String[] args) {
        List<BesoinProjet> projets = List.of(
            new BesoinProjet("GestionUniversitaire V1 (JDK seul)", false, true, false, false),
            new BesoinProjet("GestionUniversitaire V3 (Moderne FXML/CSS)", true, false, false, false),
            new BesoinProjet("Plugin IDE Eclipse", false, false, true, false),
            new BesoinProjet("Démo fenêtre basique 1 bouton", false, true, false, true)
        );

        for (BesoinProjet p : projets) {
            System.out.println(p.nom() + " => " + recommanderApi(p));
        }
    }
}
`,
          expected: `GestionUniversitaire V1 (JDK seul) => Swing (pur Java, riche, intégré au JDK standard)
GestionUniversitaire V3 (Moderne FXML/CSS) => JavaFX (moderne : FXML, Scene Builder, CSS, Binding)
Plugin IDE Eclipse => SWT (natif performant, écosystème Eclipse)
Démo fenêtre basique 1 bouton => AWT (composants natifs bas-niveau, démo rapide)
`,
          note: 'Synthétise les critères de sélection du tableau comparatif du cours (CH7 slide 18) entre AWT, Swing, JavaFX et SWT.'
        }
      ]
    },
    {
      id: 'ch7-td-examen',
      title: 'TD & Examen : Comparatif GUI et architecture MVC (Normale 2026)',
      content: `## L'essentiel

- Ce sujet reprend deux questions authentiques de l’**Examen Normale 2026 (FS Tétouan)** autour du problème *Gestion de Store* (\`StoreDB\`).
- **Question 6 (2 pts)** : comparer **JavaFX** et **SWT** (caractéristiques principales et avantages pour des IHM modernes).
- **Question 9 (2 pts)** : décrire la structuration de l’application *Gestion de Store* selon le **modèle MVC**.
- L’exemple exécutable ci-contre simule en pur Java l’architecture MVC de *Gestion de Store* (\`Categorie\`, \`Produit\`, calcul de promotion 0–50 % et rafraîchissement de la vue).

## Exercice 1 : Examen Normale 2026, Q6 : JavaFX vs SWT (2 pts)

> **Énoncé** : Citez les principales caractéristiques de JavaFX et SWT ? Comparez leurs avantages dans le développement d’interfaces graphiques modernes ?

### Corrigé rédigé

1. **Caractéristiques de JavaFX** (\`javafx.*\`, OpenJFX) :
   - Successeur moderne de Swing/AWT, reposant sur un **Scene Graph**.
   - Séparation interface/logique via **FXML** (éditable en glisser-déposer avec **Scene Builder**).
   - Personnalisation visuelle par **CSS**, support natif du **data binding** (propriétés observables), des animations, du multimédia et de la 2D/3D.
   - Modulable et portable (SDK / dépendances Maven OpenJFX depuis Java 11).
2. **Caractéristiques de SWT** (\`org.eclipse.swt.*\`, Eclipse Foundation) :
   - Utilise les **composants graphiques natifs** du système d’exploitation via des bibliothèques natives (JNI), tout en offrant une palette plus riche qu’AWT.
   - Supporte le Look & Feel natif et propulse notamment **Eclipse IDE**.
3. **Comparaison pour les IHM modernes** :
   - **JavaFX** l’emporte pour la **modernité visuelle** (CSS, animations), la **productivité** (FXML/Scene Builder, binding) et la **portabilité** sans dépendre des widgets natifs de chaque OS.
   - **SWT** conserve l’avantage pour les **outils lourds à intégration OS native** (IDE, outils Eclipse) où la réactivité native prime sur la personnalisation CSS.

## Exercice 2 : Examen Normale 2026, Q9 : Architecture MVC de *Gestion de Store* (2 pts)

> **Énoncé** : Décrivez comment structurer l’application Desktop *Gestion de Store* selon le modèle MVC ?

### Corrigé structuré

\`\`\`diagram
dir: TB
node vue "Vue : StoreFrame (Swing)" [accent]
  sub: txtNom, spPrix, slPromo, cbCat, jtProduit
  pos: 0,0
node ctrl "Contrôleur : StoreController" [amber]
  sub: validation, addproduct(), loadproduct(), importproducts()
  pos: 0,1
node model "Modèle : Categorie, Produit" [green]
  sub: ProduitDAO / ConnexionBD
  pos: 0,2
node db "StoreDB (MySQL)" [green]
  pos: 1,2

vue <-> ctrl : événements (ActionListener) | MAJ DefaultTableModel
ctrl -> model : objets Produit / Categorie
model <-> db : persistance DAO
\`\`\`

- **Modèle (\`model\`)** : classes métier \`Categorie(idCat, nomCat)\` et \`Produit(idPrd, nomPrd, prix, promo, refCategorie)\`, plus les règles métier (prix positif, calcul du prix remisé). Les opérations SQL sont déléguées à une couche **DAO** (\`ProduitDAO\`, \`CategorieDAO\`, \`ConnexionBD\`).
- **Vue (\`view\`)** : fenêtre Swing \`StoreFrame\` contenant \`txtNom\`, \`spPrix\`, \`slPromo\`, \`cbCat\`, \`jtProduit\` et les boutons \`btnAdd\`, \`btnLoad\`, \`btnImport\`. Aucune requête SQL n’y apparaît.
- **Contrôleur (\`controller\`)** : \`StoreController\` écoute les clics sur les 3 boutons, valide la saisie, appelle le Modèle/DAO et met à jour le \`DefaultTableModel\` du \`JTable\`.

:::exam Conseil de rédaction
Sur une question de 2 points en examen écrit (1h30), allez droit au but : **un petit schéma**, **3 puces claires** (Modèle / Vue / Contrôleur) reliées aux **noms exacts** du sujet (\`Produit\`, \`Categorie\`, \`jtProduit\`, \`addproduct\`).
:::`,
      examples: [
        {
          id: 'ch7-exam-store-mvc',
          title: 'Simulation MVC de l’application Gestion de Store (Examen Normale 2026)',
          code: `import java.util.*;

public class Main {
    // MODÈLE
    record Categorie(int idCat, String nomCat) {}
    record Produit(int idPrd, String nomPrd, double prix, int promoPct, int refCategorie) {
        double prixNet() { return prix * (1.0 - promoPct / 100.0); }
    }

    static class StoreModel {
        private final Map<Integer, Categorie> categories = new LinkedHashMap<>();
        private final List<Produit> produits = new ArrayList<>();
        private int nextId = 1;

        void ajouterCategorie(int id, String nom) { categories.put(id, new Categorie(id, nom)); }
        String nomCategorie(int idCat) {
            Categorie c = categories.get(idCat);
            return c != null ? c.nomCat() : "Inconnue";
        }
        Produit ajouterProduit(String nom, double prix, int promo, int idCat) {
            if (nom == null || nom.isBlank()) throw new IllegalArgumentException("Nom produit vide");
            if (prix <= 0) throw new IllegalArgumentException("Prix doit être > 0");
            if (promo < 0 || promo > 50 || promo % 10 != 0) throw new IllegalArgumentException("Promo invalide");
            if (!categories.containsKey(idCat)) throw new IllegalArgumentException("Catégorie inexistante");
            Produit p = new Produit(nextId++, nom.trim(), prix, promo, idCat);
            produits.add(p);
            return p;
        }
        List<Produit> lister() { return Collections.unmodifiableList(produits); }
    }

    // VUE (simulée)
    static class StoreView {
        void afficherTable(StoreModel model) {
            System.out.println("ID | Produit          | Prix     | Promo | Net      | Catégorie");
            System.out.println("-------------------------------------------------------------------");
            for (Produit p : model.lister()) {
                System.out.printf("%-2d | %-16s | %8.2f | %4d%% | %8.2f | %s%n",
                    p.idPrd(), p.nomPrd(), p.prix(), p.promoPct(), p.prixNet(), model.nomCategorie(p.refCategorie()));
            }
        }
        void message(String m) { System.out.println("[Info] " + m); }
    }

    // CONTRÔLEUR
    static class StoreController {
        private final StoreModel model;
        private final StoreView view;
        StoreController(StoreModel m, StoreView v) { this.model = m; this.view = v; }

        void addproduct(String nom, double prix, int promo, int idCat) {
            try {
                Produit p = model.ajouterProduit(nom, prix, promo, idCat);
                view.message("Produit ajouté : " + p.nomPrd());
            } catch (IllegalArgumentException e) {
                view.message("Refus : " + e.getMessage());
            }
        }
        void loadproduct() { view.afficherTable(model); }
    }

    public static void main(String[] args) {
        StoreModel model = new StoreModel();
        model.ajouterCategorie(1, "Informatique");
        model.ajouterCategorie(2, "Accessoires");

        StoreController ctrl = new StoreController(model, new StoreView());
        ctrl.addproduct("PC Portable", 7500.0, 10, 1);
        ctrl.addproduct("Souris Optique", 120.0, 20, 2);
        ctrl.addproduct("", 50.0, 0, 1);
        ctrl.loadproduct();
    }
}
`,
          expected: `[Info] Produit ajouté : PC Portable
[Info] Produit ajouté : Souris Optique
[Info] Refus : Nom produit vide
ID | Produit          | Prix     | Promo | Net      | Catégorie
-------------------------------------------------------------------
1  | PC Portable      |  7500.00 |   10% |  6750.00 | Informatique
2  | Souris Optique   |   120.00 |   20% |    96.00 | Accessoires
`,
          note: 'Reproduit l’architecture MVC de l’examen Normale 2026 (`StoreDB`) : `Produit` et `Categorie` dans le Modèle, rendu tabulaire avec nom de catégorie dans la Vue, et orchestration dans le Contrôleur.'
        }
      ]
    }
  ]
});
