window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch8',
  number: 8,
  title: 'Interfaces Graphiques avec JavaFX',
  duration: '3 h 30',
  description: 'Construire des interfaces modernes avec JavaFX : cycle de vie d’une Application, composants et layouts, FXML, événements et binding, MVC avec TableView, CSS et tâches de fond sans bloquer le thread graphique.',
  topics: [
    {
      id: 'ch8-cycle-vie',
      title: 'JavaFX : architecture, Application et cycle de vie',
      content: `## De AWT/Swing à JavaFX

JavaFX est la **bibliothèque d’interface graphique moderne** de la plateforme Java. Elle succède à **AWT** (1995, composants natifs « heavyweight ») puis à **Swing** (1997, composants dessinés en Java « lightweight »). JavaFX 2.0 (2011) a introduit un **graphe de scène**, le **CSS**, le **binding** de propriétés et la possibilité de définir l’interface en **FXML**. Depuis **Java 11**, JavaFX n’est plus livré avec le JDK : c’est le projet séparé **OpenJFX**, distribué en modules Maven/Gradle.

| Aspect | AWT | Swing | JavaFX |
|---|---|---|---|
| Rendu | Composants natifs | Dessin Java | Graphe de scène accéléré |
| Look | Dépend de l’OS | Look and Feel | **CSS** et thèmes |
| Mise en page | LayoutManagers | LayoutManagers | **Panes** + contraintes |
| Données | Peu intégré | Peu intégré | **Properties + binding** |
| Interface | Code | Code | Code **ou FXML** |
| Statut | Historique | Maintenu | **Recommandé** |

## Modules et dépendances Maven

JavaFX est découpé en modules : \`javafx.base\` (propriétés, collections observables), \`javafx.graphics\` (Stage, Scene, Node), \`javafx.controls\` (Button, TableView…), \`javafx.fxml\` (FXMLLoader), \`javafx.media\`, \`javafx.web\`.

\`\`\`xml
<dependency>
    <groupId>org.openjfx</groupId>
    <artifactId>javafx-controls</artifactId>
    <version>21.0.2</version>
</dependency>
<dependency>
    <groupId>org.openjfx</groupId>
    <artifactId>javafx-fxml</artifactId>
    <version>21.0.2</version>
</dependency>
\`\`\`

Le plugin \`org.openjfx:javafx-maven-plugin\` lance l’application avec le module-path correct (\`mvn javafx:run\`). Sans lui, il faut passer \`--module-path\` et \`--add-modules javafx.controls,javafx.fxml\` à la JVM.

## Le thread JavaFX (FX Application Thread)

Toute modification de l’interface doit se faire sur **un seul thread** : le *JavaFX Application Thread*. Les nœuds (\`Node\`) ne sont **pas thread-safe**. Depuis un autre thread, on publie une tâche avec \`Platform.runLater(Runnable)\` ; elle sera exécutée dès que possible sur le thread FX. \`Platform.exit()\` arrête la boucle d’événements et déclenche \`stop()\`.

\`\`\`java
new Thread(() -> {
    String resultat = calculLong();
    Platform.runLater(() -> label.setText(resultat)); // obligatoire
}).start();
\`\`\`

## Cycle de vie d’une Application

\`\`\`diagram
launch(args)
   │  (thread "JavaFX-Launcher")
   ▼
init()            ← préparation, PAS de nœuds UI
   │
   ▼
start(Stage)      ← thread FX : construire Scene + show()
   │
   ▼
boucle d'événements (affichage, clics, runLater…)
   │
   ▼
stop()            ← thread FX : sauvegarde, fermeture
\`\`\`

| Méthode | Thread d’exécution | Rôle |
|---|---|---|
| \`launch(args)\` | appelant | Démarre le toolkit, appelle \`init\` puis \`start\` |
| \`init()\` | Launcher | Chargement des données, pas de composants graphiques |
| \`start(Stage)\` | **FX** | Construit la scène et affiche la fenêtre (\`stage.show()\`) |
| \`stop()\` | **FX** | Libère les ressources à la fermeture |

\`\`\`java
import javafx.application.Application;
import javafx.application.Platform;
import javafx.scene.Scene;
import javafx.scene.control.Label;
import javafx.scene.layout.StackPane;
import javafx.stage.Stage;

public class HelloApp extends Application {
    @Override
    public void init() {
        System.out.println("init : préparation des données");
    }

    @Override
    public void start(Stage stage) {
        Label label = new Label("Bonjour JavaFX !");
        Scene scene = new Scene(new StackPane(label), 320, 120);
        stage.setTitle("Hello");
        stage.setScene(scene);
        stage.show();
        Platform.runLater(() -> System.out.println("tâche exécutée sur le thread FX"));
    }

    @Override
    public void stop() {
        System.out.println("stop : fermeture propre");
    }

    public static void main(String[] args) {
        launch(args); // point d'entrée JavaFX
    }
}
\`\`\`

:::exam Cycle de vie
- \`launch()\` est **statique** et ne revient qu’à la fin de l’application ; \`start()\` est **abstraite** et doit être redéfinie.
- \`init()\` et \`stop()\` sont **optionnelles** ; \`start(Stage)\` est **obligatoire**.
- Une \`Stage\` est une **fenêtre** ; une \`Scene\` est son **contenu** ; la racine de la scène est un \`Parent\` (souvent un \`Pane\`).
- \`stage.show()\` rend la fenêtre visible ; \`stage.setScene(scene)\` doit être appelé avant.
- \`Platform.exit()\` termine l’application ; \`System.exit()\` est brutal et contourne \`stop()\`.
:::

:::piege Ne pas confondre
\`Application\` n’est pas un \`Stage\`. On ne crée pas de \`new Stage()\` dans \`main\` : c’est JavaFX qui fournit la \`Stage\` principale à \`start\`. Et on ne touche **jamais** à un composant depuis \`init()\` : la scène n’existe pas encore.
:::

:::astuce module-info
En projet modulaire, déclarez \`requires javafx.controls; requires javafx.fxml;\` et \`opens mon.paquet to javafx.fxml;\` pour que \`FXMLLoader\` puisse injecter les champs \`@FXML\` par réflexion. En classpath simple, ces directives ne sont pas nécessaires.
:::
`,
      examples: [
        {
          id: 'ch8-cycle-vie-demo',
          title: 'Simulation du cycle de vie : launch(), init(), start(Stage), stop()',
          code: `import java.util.ArrayDeque;
import java.util.Queue;

public class Main {

    // --- Simulation minimaliste du toolkit JavaFX (JDK seul) ---
    static class Platform {
        private static final Queue<Runnable> fileFx = new ArrayDeque<>();
        private static boolean actif = true;

        static void runLater(Runnable tache) {
            fileFx.add(tache);
            System.out.println("[Platform] runLater : tache ajoutee a la file FX");
        }

        static void drainer() {
            Runnable tache;
            while ((tache = fileFx.poll()) != null) {
                tache.run();
            }
        }

        static void exit() {
            actif = false;
            System.out.println("[Platform] exit() : boucle d'evenements arretee");
        }

        static boolean estActif() { return actif; }
    }

    static class Scene {
        private final String racine;
        Scene(String racine) { this.racine = racine; }
        public String toString() { return "Scene[" + racine + "]"; }
    }

    static class Stage {
        private String titre = "";
        private Scene scene;

        void setTitle(String titre) {
            this.titre = titre;
            System.out.println("[Stage] setTitle(\\"" + titre + "\\")");
        }

        void setScene(Scene scene) {
            this.scene = scene;
            System.out.println("[Stage] setScene(" + scene + ")");
        }

        void show() {
            System.out.println("[Stage] show() : fenetre visible — " + titre);
        }
    }

    static abstract class Application {
        void init() { }
        abstract void start(Stage stage);
        void stop() { }
    }

    static class Launcher {
        static void launch(Application app, String... args) {
            System.out.println("[Toolkit] launch() : demarrage du toolkit JavaFX simule");
            System.out.println("[Thread principal] appel de init() hors thread FX");
            app.init();
            System.out.println("[FX Application Thread] appel de start(Stage)");
            Stage stage = new Stage();
            app.start(stage);
            Platform.drainer();
            stage.show();
            Platform.drainer();
            System.out.println("[FX Application Thread] fermeture demandee");
            app.stop();
            Platform.exit();
        }
    }

    static class HelloApp extends Application {
        private int compteur = 0;

        public void init() {
            System.out.println("  init() : chargement de la configuration (compteur = " + compteur + ")");
        }

        public void start(Stage stage) {
            stage.setTitle("Demo cycle de vie");
            stage.setScene(new Scene("VBox[Label]"));
            Platform.runLater(() -> System.out.println("[FX] tache 1 : label.setText(\\"Bienvenue\\")"));
            Platform.runLater(() -> System.out.println("[FX] tache 2 : compteur = " + (++compteur)));
        }

        public void stop() {
            System.out.println("  stop() : sauvegarde puis liberation des ressources");
        }
    }

    public static void main(String[] args) {
        Launcher.launch(new HelloApp(), args);
        System.out.println("Application terminee, la JVM peut se fermer.");
    }
}
`,
          expected: `[Toolkit] launch() : demarrage du toolkit JavaFX simule
[Thread principal] appel de init() hors thread FX
  init() : chargement de la configuration (compteur = 0)
[FX Application Thread] appel de start(Stage)
[Stage] setTitle("Demo cycle de vie")
[Stage] setScene(Scene[VBox[Label]])
[Platform] runLater : tache ajoutee a la file FX
[Platform] runLater : tache ajoutee a la file FX
[FX] tache 1 : label.setText("Bienvenue")
[FX] tache 2 : compteur = 1
[Stage] show() : fenetre visible — Demo cycle de vie
[FX Application Thread] fermeture demandee
  stop() : sauvegarde puis liberation des ressources
[Platform] exit() : boucle d'evenements arretee
Application terminee, la JVM peut se fermer.
`,
          note: 'Simulation en Java pur du toolkit JavaFX (aucune dépendance) : `launch` appelle `init` puis `start(Stage)` sur le « thread FX », les tâches `Platform.runLater` sont mises en file et exécutées dans l’ordre avant `show()`, puis `stop()` et `Platform.exit()`. Le vrai code JavaFX correspondant figure dans la leçon.'
        }
      ]
    },
    {
      id: 'ch8-composants',
      title: 'Composants, conteneurs et layouts JavaFX (+ FXML)',
      content: `## Le graphe de scène

Une interface JavaFX est un **arbre de nœuds**. \`Stage\` contient une \`Scene\`, dont la **racine** est un \`Parent\` (conteneur). Chaque \`Parent\` peut contenir des enfants ; les \`Control\` (boutons, champs…) sont des feuilles ou de petits sous-arbres.

\`\`\`diagram
Stage (fenêtre)
 └── Scene
      └── BorderPane (racine)
           ├── top    : MenuBar
           ├── center : TableView
           └── bottom : HBox
                         ├── Button "Annuler"
                         └── Button "Valider"
\`\`\`

Hiérarchie des classes principales :

\`\`\`diagram
Node
 ├── Parent
 │    ├── Region
 │    │    ├── Pane (VBox, HBox, BorderPane, GridPane, StackPane…)
 │    │    └── Control (Button, Label, TextField, TableView…)
 │    └── Group
 └── Shape, ImageView, Text…
\`\`\`

## Contrôles usuels

| Contrôle | Usage | Événement / propriété clé |
|---|---|---|
| \`Label\` | Texte non éditable | \`text\` |
| \`Button\` | Action | \`setOnAction\` |
| \`TextField\` | Saisie une ligne | \`textProperty()\` |
| \`PasswordField\` | Mot de passe masqué | \`text\` |
| \`TextArea\` | Saisie multi-lignes | \`text\` |
| \`CheckBox\` | Case à cocher | \`selectedProperty()\` |
| \`RadioButton\` | Choix exclusif via \`ToggleGroup\` | \`selected\` |
| \`ComboBox<T>\` | Liste déroulante | \`getSelectionModel()\` |
| \`ListView<T>\` | Liste | \`getSelectionModel()\` |
| \`TableView<T>\` | Tableau de colonnes | \`getItems()\`, \`getSelectionModel()\` |
| \`Slider\` | Valeur numérique glissante | \`valueProperty()\` |
| \`ProgressBar\` | Progression | \`progressProperty()\` |
| \`DatePicker\` | Date | \`valueProperty()\` |
| \`MenuBar\` | Menus | \`Menu\`, \`MenuItem\` |

## Conteneurs et layouts

| Layout | Principe | Cas d’usage |
|---|---|---|
| \`VBox\` | Empile **verticalement** | Formulaire, menu latéral |
| \`HBox\` | Aligne **horizontalement** | Barre d’outils, boutons |
| \`BorderPane\` | 5 zones : top, bottom, left, right, center | Fenêtre principale |
| \`GridPane\` | Grille ligne/colonne avec contraintes | Formulaires alignés |
| \`FlowPane\` | Flux qui passe à la ligne | Galerie, étiquettes |
| \`StackPane\` | Superpose au centre | Calque, message par-dessus |
| \`AnchorPane\` | Ancre les enfants aux bords | Redimensionnement libre |
| \`TilePane\` | Tuiles de taille uniforme | Cartes, vignettes |

Les marges et espacements se règlent avec \`setSpacing\`, \`setPadding\`, \`setVgap\`/\`setHgap\`, \`VBox.setVgrow\`, \`HBox.setHgrow\` et \`setAlignment(Pos.CENTER)\`.

\`\`\`java
VBox formulaire = new VBox(10);
formulaire.setPadding(new Insets(16));

HBox ligneNom = new HBox(6, new Label("Nom :"), new TextField());
HBox actions = new HBox(8, new Button("Annuler"), new Button("Valider"));
actions.setAlignment(Pos.CENTER_RIGHT);

formulaire.getChildren().addAll(new Label("Inscription"), ligneNom, actions);
\`\`\`

## FXML et Scene Builder

**FXML** est un format XML déclaratif qui décrit la scène. **Scene Builder** est l’éditeur visuel qui produit ce XML. Le fichier est chargé par \`FXMLLoader\`, qui **instancie** les composants et **injecte** les champs annotés \`@FXML\` dans le contrôleur.

\`\`\`xml
<?xml version="1.0" encoding="UTF-8"?>
<?import javafx.scene.control.*?>
<?import javafx.scene.layout.*?>

<VBox xmlns:fx="http://javafx.com/fxml"
      fx:controller="mon.app.InscriptionController"
      spacing="10" prefWidth="360">
    <Label text="Inscription" styleClass="titre"/>
    <TextField fx:id="champNom" promptText="Votre nom"/>
    <Button text="Valider" onAction="#valider"/>
</VBox>
\`\`\`

\`\`\`java
public class InscriptionController {
    @FXML private TextField champNom; // même nom que fx:id
    @FXML private Label message;

    @FXML
    private void valider(ActionEvent event) {
        String nom = champNom.getText().trim();
        if (nom.isEmpty()) {
            message.setText("Le nom est obligatoire");
        } else {
            message.setText("Bienvenue " + nom);
        }
    }
}
\`\`\`

Chargement :

\`\`\`java
FXMLLoader loader = new FXMLLoader(getClass().getResource("/fxml/inscription.fxml"));
Parent racine = loader.load();
InscriptionController ctrl = loader.getController();
stage.setScene(new Scene(racine));
\`\`\`

:::exam FXML
- \`fx:id="champNom"\` correspond au champ Java \`@FXML private TextField champNom;\` (même nom, visibilité privée acceptée).
- \`onAction="#valider"\` appelle la méthode \`@FXML\` du contrôleur ; elle peut prendre un \`ActionEvent\` ou aucun paramètre.
- \`FXMLLoader.load()\` peut lever \`IOException\` : à traiter avec \`try/catch\` ou \`throws\`.
- \`getClass().getResource("/fxml/...")\` cherche dans le **classpath** ; le chemin commence par \`/\` pour partir de la racine.
- Le contrôleur est instancié **par le loader** : ne pas faire \`new InscriptionController()\` soi-même.
:::

:::piege Layouts
\`setPrefWidth\` n’est qu’une **préférence** : un \`BorderPane\` ou un \`HBox\` peut étirer ou compresser un enfant. Pour qu’un enfant occupe l’espace restant, utilisez \`HBox.setHgrow(noeud, Priority.ALWAYS)\` et \`setMaxWidth(Double.MAX_VALUE)\`. Un \`Node\` ne peut apparaître qu’**une seule fois** dans le graphe : le réutiliser ailleurs le déplace.
:::

:::astuce Choix du layout
Partez d’un \`BorderPane\` pour la structure générale, mettez un \`VBox\`/\`GridPane\` dans la zone centrale, et des \`HBox\` pour les barres d’actions. Réservez \`AnchorPane\` aux positions absolues et \`StackPane\` aux superpositions (spinner, message d’erreur).
:::
`,
      examples: [
        {
          id: 'ch8-layout-demo',
          title: 'Arbre de scène et conteneurs : rendu ASCII d’un formulaire VBox/HBox',
          code: `import java.util.ArrayList;
import java.util.List;

public class Main {

    static abstract class Node {
        final String type;
        final List<Node> children = new ArrayList<>();
        Node(String type) { this.type = type; }

        Node add(Node... noeuds) {
            for (Node n : noeuds) children.add(n);
            return this;
        }

        abstract String description();

        int count() {
            int total = 1;
            for (Node n : children) total += n.count();
            return total;
        }

        int depth() {
            int max = 0;
            for (Node n : children) max = Math.max(max, n.depth());
            return 1 + max;
        }
    }

    static class Label extends Node {
        final String texte;
        Label(String texte) { super("Label"); this.texte = texte; }
        String description() { return "Label \\"" + texte + "\\""; }
    }

    static class Button extends Node {
        final String texte;
        Button(String texte) { super("Button"); this.texte = texte; }
        String description() { return "Button \\"" + texte + "\\""; }
    }

    static class TextField extends Node {
        final String prompt;
        TextField(String prompt) { super("TextField"); this.prompt = prompt; }
        String description() { return "TextField (prompt=\\"" + prompt + "\\")"; }
    }

    static class RadioButton extends Node {
        final String texte;
        RadioButton(String texte) { super("RadioButton"); this.texte = texte; }
        String description() { return "RadioButton \\"" + texte + "\\""; }
    }

    static class Pane extends Node {
        final String options;
        Pane(String type, String options) { super(type); this.options = options; }
        String description() { return type + " (" + options + ")"; }
    }

    static void render(Node n, String prefix, boolean dernier, StringBuilder sb) {
        sb.append(prefix).append(dernier ? "└── " : "├── ").append(n.description()).append("\\n");
        String sousPrefixe = prefix + (dernier ? "    " : "│   ");
        for (int i = 0; i < n.children.size(); i++) {
            render(n.children.get(i), sousPrefixe, i == n.children.size() - 1, sb);
        }
    }

    static int compterControles(Node n) {
        int total = (n instanceof Button || n instanceof TextField || n instanceof RadioButton) ? 1 : 0;
        for (Node enfant : n.children) total += compterControles(enfant);
        return total;
    }

    public static void main(String[] args) {
        Pane racine = new Pane("VBox", "spacing=8, padding=12");
        racine.add(new Label("Inscription"));

        Pane ligneNom = new Pane("HBox", "spacing=6");
        ligneNom.add(new Label("Nom :"), new TextField("Votre nom"));
        racine.add(ligneNom);

        Pane ligneNote = new Pane("HBox", "spacing=6");
        ligneNote.add(new Label("Note :"), new TextField("0-20"));
        racine.add(ligneNote);

        racine.add(new Label("Civilite"));

        Pane ligneRadio = new Pane("HBox", "spacing=6");
        ligneRadio.add(new RadioButton("Mme"), new RadioButton("M."));
        racine.add(ligneRadio);

        Pane actions = new Pane("HBox", "spacing=8, align=RIGHT");
        actions.add(new Button("Annuler"), new Button("Valider"));
        racine.add(actions);

        System.out.println("=== Arbre de scene (wireframe) ===");
        System.out.println(racine.description());

        StringBuilder arbre = new StringBuilder();
        for (int i = 0; i < racine.children.size(); i++) {
            render(racine.children.get(i), "", i == racine.children.size() - 1, arbre);
        }
        System.out.print(arbre);

        System.out.println("Nombre total de noeuds : " + racine.count());
        System.out.println("Profondeur maximale : " + racine.depth());
        System.out.println("Controles interactifs : " + compterControles(racine));
    }
}
`,
          expected: `=== Arbre de scene (wireframe) ===
VBox (spacing=8, padding=12)
├── Label "Inscription"
├── HBox (spacing=6)
│   ├── Label "Nom :"
│   └── TextField (prompt="Votre nom")
├── HBox (spacing=6)
│   ├── Label "Note :"
│   └── TextField (prompt="0-20")
├── Label "Civilite"
├── HBox (spacing=6)
│   ├── RadioButton "Mme"
│   └── RadioButton "M."
└── HBox (spacing=8, align=RIGHT)
    ├── Button "Annuler"
    └── Button "Valider"
Nombre total de noeuds : 15
Profondeur maximale : 3
Controles interactifs : 6
`,
          note: 'Simulation en Java pur d’un graphe de scène : `Pane` (VBox/HBox), `Label`, `TextField`, `RadioButton` et `Button`. Le parcours récursif produit le wireframe ASCII, le nombre de nœuds, la profondeur et le nombre de contrôles interactifs. Dans la vraie application, ces nœuds sont les classes `javafx.scene.control.*` et `javafx.scene.layout.*`.'
        }
      ]
    },
    {
      id: 'ch8-evenements',
      title: 'Événements, propriétés et binding en JavaFX',
      content: `## Le modèle d’événements

Un **événement** (\`Event\`) représente une action : clic, touche, changement de fenêtre. JavaFX le propage le long du graphe de scène en trois phases :

\`\`\`diagram
1. CAPTURING : racine ───────────────▶ cible   (filtres)
2. TARGET    :                cible            (handler de la cible)
3. BUBBLING  : cible ───────────────▶ racine   (handlers)
\`\`\`

- \`addEventFilter(type, handler)\` : phase de **capture** (descendante), utile pour intercepter avant les enfants.
- \`addEventHandler(type, handler)\` : phase de **remontée** (bubbling), comportement par défaut.
- \`setOnAction(...)\` est un raccourci pour l’événement principal d’un contrôle (\`ActionEvent\` pour un bouton).
- \`event.consume()\` arrête la propagation : le parent ne recevra pas l’événement.

| Événement | Déclencheur | Propriétés utiles |
|---|---|---|
| \`ActionEvent\` | Bouton, menu, \`TextField\` (Entrée) | \`getSource()\` |
| \`MouseEvent\` | Clic, survol, glisser | \`getX()\`, \`getY()\`, \`getButton()\` |
| \`KeyEvent\` | Touche pressée/relâchée | \`getCode()\`, \`isControlDown()\` |
| \`WindowEvent\` | Fermeture de fenêtre | \`WINDOW_CLOSE_REQUEST\` |
| \`ListChangeListener\` | Modification d’\`ObservableList\` | \`wasAdded()\`, \`getAddedSubList()\` |

\`\`\`java
Button valider = new Button("Valider");
valider.setOnAction(e -> enregistrer());          // lambda = EventHandler<ActionEvent>

scene.addEventFilter(KeyEvent.KEY_PRESSED, e -> {  // capture
    if (e.getCode() == KeyCode.ESCAPE) {
        Platform.exit();
    }
});

champNom.textProperty().addListener((obs, ancien, nouveau) -> {
    System.out.println("saisie : " + ancien + " -> " + nouveau);
});
\`\`\`

## Propriétés observables

Une **propriété** encapsule une valeur et **notifie** ses observateurs lorsqu’elle change. C’est la brique de base du binding et de la réactivité de l’interface.

| Type | Implémentation simple | Valeur |
|---|---|---|
| \`StringProperty\` | \`SimpleStringProperty\` | \`String\` |
| \`IntegerProperty\` | \`SimpleIntegerProperty\` | \`int\` |
| \`DoubleProperty\` | \`SimpleDoubleProperty\` | \`double\` |
| \`BooleanProperty\` | \`SimpleBooleanProperty\` | \`boolean\` |
| \`ObjectProperty<T>\` | \`SimpleObjectProperty<T>\` | objet |

Un contrôle expose ses propriétés : \`label.textProperty()\`, \`slider.valueProperty()\`, \`checkBox.selectedProperty()\`, \`progressBar.progressProperty()\`, \`tableView.getSelectionModel().selectedItemProperty()\`.

## ChangeListener vs InvalidationListener

| | \`ChangeListener<T>\` | \`InvalidationListener\` |
|---|---|---|
| Reçoit | ancienne **et** nouvelle valeur | aucune valeur |
| Déclenchement | à chaque changement effectif | quand la valeur devient invalide |
| Usage | affichage, journal | recalcul paresseux, binding |

\`\`\`java
label.textProperty().addListener((obs, avant, apres) ->
        System.out.println(avant + " -> " + apres));   // ChangeListener
totalBinding.addListener(obs -> recalculer());          // InvalidationListener
\`\`\`

## Binding : lier des valeurs

\`bind\` relie une propriété **cible** à une source : la cible devient **en lecture seule** et se met à jour automatiquement.

\`\`\`java
Label prix = new Label();
prix.textProperty().bind(Bindings.concat("Prix : ", champPrix.textProperty(), " DH"));

IntegerProperty quantite = new SimpleIntegerProperty(2);
IntegerProperty prixUnitaire = new SimpleIntegerProperty(100);
IntegerProperty total = new SimpleIntegerProperty();
total.bind(prixUnitaire.multiply(quantite)); // 200

champNom.textProperty().bindBidirectional(champPseudo.textProperty()); // dans les deux sens
\`\`\`

\`Bindings\` fournit aussi \`add\`, \`subtract\`, \`divide\`, \`concat\`, \`format\`, \`createStringBinding\`, \`and\`, \`or\`, \`not\`, \`when(cond).then(a).otherwise(b)\`, \`min\`, \`max\`.

:::exam Propriétés et binding
- \`bind()\` rend la propriété **liée** : appeler \`set()\` dessus lève \`RuntimeException\` (« A bound value cannot be set »). Utilisez \`unbind()\` pour reprendre la main.
- \`bindBidirectional()\` met à jour les **deux** propriétés ; \`unbindBidirectional()\` défait le lien.
- Un \`ChangeListener\` n’est **pas** appelé si la nouvelle valeur est égale à l’ancienne (pour les types standard) ; un \`InvalidationListener\` peut l’être.
- \`Bindings.concat(a, b)\` produit une \`StringBinding\` **observable** : elle se recalcule quand \`a\` ou \`b\` change.
- Une propriété JavaFX n’est **pas thread-safe** : la modifier depuis un autre thread exige \`Platform.runLater\`.
:::

:::piege Fuites de listeners
Un listener conserve une **référence forte** vers son objet cible. Si vous ajoutez un listener à un modèle de longue durée (singleton, service) depuis une vue détruite, la vue n’est **jamais** libérée : fuite mémoire. Retirez systématiquement avec \`removeListener(...)\` (gardez la référence du listener) ou utilisez des **WeakListener** (\`WeakChangeListener\`). Les bindings doivent aussi être coupés (\`unbind\`) quand la vue disparaît.
:::

:::astuce Calculs dérivés
Pour un total, ne dupliquez pas la logique dans chaque handler : créez un binding (\`Bindings.multiply\`) ou une \`ObservableValue\` dérivée. L’interface reste cohérente même si la valeur change par un autre chemin.
:::
`,
      examples: [
        {
          id: 'ch8-binding-demo',
          title: 'Propriétés observables, listeners et binding simulés',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;

public class Main {

    static class Property<T> {
        private T valeur;
        private final List<Consumer<T>> ecouteurs = new ArrayList<>();

        Property(T valeur) { this.valeur = valeur; }

        T get() { return valeur; }

        void set(T nouvelle) {
            if (!Objects.equals(valeur, nouvelle)) {
                valeur = nouvelle;
                for (Consumer<T> e : new ArrayList<>(ecouteurs)) {
                    e.accept(nouvelle);
                }
            }
        }

        void addListener(Consumer<T> e) { ecouteurs.add(e); }
        void removeListener(Consumer<T> e) { ecouteurs.remove(e); }
        int nbEcouteurs() { return ecouteurs.size(); }
    }

    // Equivalent simplifie de Bindings.concat(a, b)
    static Property<String> concat(Property<String> a, Property<String> b) {
        Property<String> resultat = new Property<>(a.get() + b.get());
        a.addListener(v -> resultat.set(a.get() + b.get()));
        b.addListener(v -> resultat.set(a.get() + b.get()));
        return resultat;
    }

    // Equivalent simplifie de Bindings.multiply(a, b)
    static Property<Integer> multiply(Property<Integer> a, Property<Integer> b) {
        Property<Integer> resultat = new Property<>(a.get() * b.get());
        a.addListener(v -> resultat.set(a.get() * b.get()));
        b.addListener(v -> resultat.set(a.get() * b.get()));
        return resultat;
    }

    // Equivalent simplifie de bindBidirectional
    static void bindBidirectional(Property<String> a, Property<String> b) {
        a.addListener(b::set);
        b.addListener(a::set);
    }

    public static void main(String[] args) {
        Property<Integer> prix = new Property<>(100);
        Property<Integer> quantite = new Property<>(2);
        Property<Integer> total = multiply(prix, quantite);

        System.out.println("prix = 100, quantite = 2 -> total = " + total.get());

        quantite.set(3);
        System.out.println("quantite.set(3) -> total = " + total.get() + " (binding recalcule)");

        prix.set(120);
        System.out.println("prix.set(120) -> total = " + total.get());

        System.out.println("Ecouteurs sur prix : " + prix.nbEcouteurs() + " ; sur quantite : " + quantite.nbEcouteurs());

        Property<String> prenom = new Property<>("Amina");
        Property<String> nom = new Property<>("El Amrani");
        Property<String> identite = concat(concat(prenom, new Property<>(" ")), nom);
        System.out.println("identite = \\"" + identite.get() + "\\"");

        prenom.set("Yassine");
        System.out.println("prenom.set(\\"Yassine\\") -> \\"" + identite.get() + "\\"");

        Property<String> pseudo = new Property<>("amina17");
        Property<String> miroir = new Property<>("amina17");
        bindBidirectional(pseudo, miroir);
        miroir.set("salma_ens");
        System.out.println("bindBidirectional : pseudo = " + pseudo.get() + " ; miroir = " + miroir.get());

        Property<Integer> note = new Property<>(10);
        Consumer<Integer> affichage = v -> System.out.println("  [ChangeListener] note -> " + v);
        note.addListener(affichage);
        note.set(12);
        note.removeListener(affichage);
        note.set(15);
        System.out.println("Listener retire : note = " + note.get() + ", aucune notification affichee.");
        System.out.println("Ecouteurs restants sur note : " + note.nbEcouteurs());
    }
}
`,
          expected: `prix = 100, quantite = 2 -> total = 200
quantite.set(3) -> total = 300 (binding recalcule)
prix.set(120) -> total = 360
Ecouteurs sur prix : 1 ; sur quantite : 1
identite = "Amina El Amrani"
prenom.set("Yassine") -> "Yassine El Amrani"
bindBidirectional : pseudo = salma_ens ; miroir = salma_ens
  [ChangeListener] note -> 12
Listener retire : note = 15, aucune notification affichee.
Ecouteurs restants sur note : 0
`,
          note: 'Simulation en Java pur des `Property<T>` JavaFX : notification des `ChangeListener`, `Bindings.multiply`/`concat`, `bindBidirectional` et retrait d’un listener. Le code réel (`StringProperty`, `Bindings.multiply`, `textProperty().bind(...)`) est présenté dans la leçon ; les classes JavaFX exigent le module OpenJFX.'
        }
      ]
    },
    {
      id: 'ch8-mvc',
      title: 'MVC et TableView : structurer une application JavaFX',
      content: `## Pourquoi MVC ?

Une application JavaFX devient vite illisible si toute la logique est dans \`start()\`. Le patron **MVC** sépare les responsabilités :

| Couche | Rôle | En JavaFX |
|---|---|---|
| **Modèle** | Données, règles métier, validation | \`Etudiant\`, \`ObservableList<Etudiant>\`, service |
| **Vue** | Affichage, mise en page | FXML, \`TableView\`, \`Label\`, CSS |
| **Contrôleur** | Réactions aux événements, orchestration | classe \`@FXML\`, handlers \`onAction\` |

Variantes : **MVVM** (le *ViewModel* expose des propriétés liées à la vue), **MVP** (le *Presenter* manipule une interface de vue). En JavaFX, le contrôleur FXML joue souvent le rôle de presenter. Le **modèle ne connaît jamais la vue** ; la vue observe le modèle (\`ObservableList\`, propriétés) ou le contrôleur la met à jour.

\`\`\`diagram
   Utilisateur
       │ clic
       ▼
  Contrôleur ──────► Modèle (données + règles)
       │  ▲                  │
       │  └── notification ─┘
       ▼
     Vue (TableView, labels) ──► écran
\`\`\`

## ObservableList et TableView

\`ObservableList<T>\` est une liste qui **notifie** ses observateurs (\`ListChangeListener\`). \`TableView\` s’y abonne : ajouter ou retirer un élément met le tableau à jour automatiquement.

Une colonne est un \`TableColumn<T, V>\` ; sa \`cellValueFactory\` indique **comment extraire** la valeur d’une ligne :

\`\`\`java
ObservableList<Etudiant> donnees = FXCollections.observableArrayList(
        new Etudiant(1, "Amina", 17.5),
        new Etudiant(2, "Omar", 12.0));

TableColumn<Etudiant, String> colNom = new TableColumn<>("Nom");
colNom.setCellValueFactory(cell -> new SimpleStringProperty(cell.getValue().getNom()));

TableColumn<Etudiant, Number> colNote = new TableColumn<>("Note");
colNote.setCellValueFactory(cell -> new SimpleDoubleProperty(cell.getValue().getNote()));

TableView<Etudiant> table = new TableView<>(donnees);
table.getColumns().addAll(colNom, colNote);
table.getSelectionModel().selectedItemProperty().addListener(
        (obs, ancien, selection) -> detail.setText(selection == null ? "" : selection.getNom()));
\`\`\`

\`PropertyValueFactory<>("nom")\` fonctionne par réflexion si le getter \`getNom()\` existe, mais la **lambda est typée, refactorable et plus sûre** : préférez-la.

## Édition, sélection et formulaire

- \`table.setEditable(true)\` + \`colNote.setCellFactory(TextFieldTableCell.forTableColumn())\` + \`colNote.setOnEditCommit(...)\` pour éditer une cellule.
- \`table.getSelectionModel().getSelectedItem()\` donne la ligne sélectionnée ; \`setSelectionMode(SelectionMode.MULTIPLE)\` autorise la multi-sélection.
- Un formulaire lie ses champs au modèle via \`bindBidirectional\` ou copie les valeurs dans un objet à la validation.
- La **validation** appartient au modèle/service : le contrôleur se contente d’afficher les erreurs (\`Label\` rouge, \`PseudoClass\` \`error\`).

\`\`\`java
public class EtudiantController {
    @FXML private TextField champNom;
    @FXML private TextField champNote;
    @FXML private TableView<Etudiant> table;
    @FXML private Label message;

    private final ObservableList<Etudiant> donnees = FXCollections.observableArrayList();
    private final EtudiantService service = new EtudiantService();

    @FXML
    private void initialize() {
        table.setItems(donnees);
        donnees.setAll(service.lister());
    }

    @FXML
    private void ajouter(ActionEvent event) {
        try {
            Etudiant e = service.creer(champNom.getText(), champNote.getText());
            donnees.add(e);
            message.setText("");
        } catch (IllegalArgumentException ex) {
            message.setText(ex.getMessage()); // la vue affiche l'erreur métier
        }
    }
}
\`\`\`

:::exam MVC et TableView
- \`ObservableList\` notifie la \`TableView\` : pas besoin de recréer le tableau après un \`add\`.
- \`cellValueFactory\` retourne une **\`ObservableValue\`** ; \`new SimpleStringProperty(valeur)\` est le cas typique.
- \`TableColumn\` n’affiche rien sans \`cellValueFactory\` (cellules vides).
- \`getSelectionModel().selectedItemProperty()\` est une propriété : parfait pour le binding vers un panneau de détail.
- Le contrôleur ne doit **pas** contenir les règles métier (calcul de moyenne, validation) : elles vont dans le modèle ou un service testable.
:::

:::piege Pièges classiques
- Modifier une \`ObservableList\` **hors du thread FX** : utilisez \`Platform.runLater\` ou \`Task\`/\`Service\`.
- Utiliser \`PropertyValueFactory\` avec un getter mal nommé (\`getNom()\` attendu, pas \`nom()\`).
- Oublier \`table.setItems(donnees)\` : la table reste vide même si la liste est remplie.
- Mettre la logique de validation dans le handler : impossible à tester sans lancer l’interface.
:::

:::astuce Testabilité
En isolant le **modèle** et le **service** (aucun import JavaFX), on peut les tester avec JUnit sans toolkit graphique. Le contrôleur, lui, se teste avec TestFX ou en extrayant la logique dans des méthodes pures.
:::
`,
      examples: [
        {
          id: 'ch8-mvc-demo',
          title: 'MVC en console : modèle observable, contrôleur et vue en tableau ASCII',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class Main {

    static class Etudiant {
        final int id;
        final String nom;
        final double note;

        Etudiant(int id, String nom, double note) {
            this.id = id;
            this.nom = nom;
            this.note = note;
        }

        String mention() {
            if (note >= 16) return "Excellent";
            if (note >= 14) return "Bien";
            if (note >= 12) return "Assez bien";
            if (note >= 10) return "Passable";
            return "Insuffisant";
        }
    }

    // Modele observable : toute modification notifie les vues (comme ObservableList)
    static class ModeleEtudiants {
        private final List<Etudiant> etudiants = new ArrayList<>();
        private final List<Runnable> observateurs = new ArrayList<>();
        private int prochainId = 1;

        void addObserver(Runnable r) { observateurs.add(r); }

        private void notifier() {
            for (Runnable r : observateurs) r.run();
        }

        Etudiant ajouter(String nom, double note) {
            Etudiant e = new Etudiant(prochainId++, nom, note);
            etudiants.add(e);
            notifier();
            return e;
        }

        boolean supprimer(int id) {
            boolean retire = etudiants.removeIf(e -> e.id == id);
            if (retire) notifier();
            return retire;
        }

        List<Etudiant> rechercher(String texte) {
            String cible = texte.toLowerCase(Locale.ROOT);
            List<Etudiant> resultat = new ArrayList<>();
            for (Etudiant e : etudiants) {
                if (e.nom.toLowerCase(Locale.ROOT).contains(cible)) resultat.add(e);
            }
            return resultat;
        }

        List<Etudiant> tous() { return new ArrayList<>(etudiants); }

        double moyenne() {
            if (etudiants.isEmpty()) return 0;
            double somme = 0;
            for (Etudiant e : etudiants) somme += e.note;
            return somme / etudiants.size();
        }
    }

    static class VueEtudiants {
        private int notifications = 0;

        int getNotifications() { return notifications; }

        void notifier() {
            notifications++;
            System.out.println("Vue : notification recue, la liste affichee sera rafraichie");
        }

        void afficher(List<Etudiant> liste, String titre) {
            System.out.println("=== " + titre + " ===");
            System.out.printf("%-4s %-14s %6s  %s%n", "ID", "NOM", "NOTE", "MENTION");
            for (Etudiant e : liste) {
                System.out.printf("%-4d %-14s %6.1f  %s%n", e.id, e.nom, e.note, e.mention());
            }
            System.out.println("(" + liste.size() + " etudiant(s))");
        }
    }

    static class ControleurEtudiants {
        private final ModeleEtudiants modele;
        private final VueEtudiants vue;

        ControleurEtudiants(ModeleEtudiants modele, VueEtudiants vue) {
            this.modele = modele;
            this.vue = vue;
            modele.addObserver(vue::notifier);
        }

        void afficherTout() {
            vue.afficher(modele.tous(), "Liste des etudiants");
        }

        void ajouter(String nom, double note) {
            if (nom == null || nom.isBlank()) {
                System.out.println("Controleur : ajout refuse (nom vide)");
                return;
            }
            if (note < 0 || note > 20) {
                System.out.println("Controleur : ajout refuse pour " + nom + " (note " + note + " hors bornes)");
                return;
            }
            Etudiant e = modele.ajouter(nom, note);
            System.out.println("Controleur : etudiant " + e.id + " ajoute");
        }

        void supprimer(int id) {
            if (modele.supprimer(id)) {
                System.out.println("Controleur : etudiant " + id + " supprime");
            } else {
                System.out.println("Controleur : etudiant " + id + " introuvable");
            }
        }

        void rechercher(String texte) {
            vue.afficher(modele.rechercher(texte), "Recherche \\"" + texte + "\\"");
        }
    }

    public static void main(String[] args) {
        ModeleEtudiants modele = new ModeleEtudiants();
        VueEtudiants vue = new VueEtudiants();
        ControleurEtudiants controleur = new ControleurEtudiants(modele, vue);

        System.out.println("--- Saisie dans le formulaire ---");
        controleur.ajouter("Amina", 17.5);
        controleur.ajouter("Omar", 12.0);
        controleur.ajouter("Salma", 15.0);
        controleur.ajouter("Yassine", 8.5);
        controleur.ajouter("Badr", 25.0);

        controleur.afficherTout();

        controleur.rechercher("am");
        controleur.rechercher("zz");

        controleur.supprimer(2);
        controleur.supprimer(42);
        controleur.afficherTout();

        System.out.printf("Moyenne generale : %.2f%n", modele.moyenne());
        System.out.println("Notifications envoyees a la vue : " + vue.getNotifications());
    }
}
`,
          expected: `--- Saisie dans le formulaire ---
Vue : notification recue, la liste affichee sera rafraichie
Controleur : etudiant 1 ajoute
Vue : notification recue, la liste affichee sera rafraichie
Controleur : etudiant 2 ajoute
Vue : notification recue, la liste affichee sera rafraichie
Controleur : etudiant 3 ajoute
Vue : notification recue, la liste affichee sera rafraichie
Controleur : etudiant 4 ajoute
Controleur : ajout refuse pour Badr (note 25.0 hors bornes)
=== Liste des etudiants ===
ID   NOM              NOTE  MENTION
1    Amina            17.5  Excellent
2    Omar             12.0  Assez bien
3    Salma            15.0  Bien
4    Yassine           8.5  Insuffisant
(4 etudiant(s))
=== Recherche "am" ===
ID   NOM              NOTE  MENTION
1    Amina            17.5  Excellent
(1 etudiant(s))
=== Recherche "zz" ===
ID   NOM              NOTE  MENTION
(0 etudiant(s))
Vue : notification recue, la liste affichee sera rafraichie
Controleur : etudiant 2 supprime
Controleur : etudiant 42 introuvable
=== Liste des etudiants ===
ID   NOM              NOTE  MENTION
1    Amina            17.5  Excellent
3    Salma            15.0  Bien
4    Yassine           8.5  Insuffisant
(3 etudiant(s))
Moyenne generale : 13.67
Notifications envoyees a la vue : 5
`,
          note: 'Simulation en Java pur d’une application MVC : `ModeleEtudiants` joue le rôle d’`ObservableList` (observateurs notifiés à chaque ajout/suppression), `ControleurEtudiants` valide et orchestre, `VueEtudiants` affiche une `TableView` en ASCII (colonnes ID, Nom, Note, Mention). L’exemple réel `TableView` + `cellValueFactory` est dans la leçon.'
        }
      ]
    },
    {
      id: 'ch8-styles',
      title: 'CSS, apparence et ressources dans JavaFX',
      content: `## JavaFX CSS n’est pas du CSS web

JavaFX possède son propre moteur CSS. La syntaxe est proche, mais les propriétés sont **préfixées par \`-fx-\`** et le modèle de boîte diffère. Les feuilles de style portent l’extension \`.css\` et s’appliquent à la scène.

| Web | JavaFX | Rôle |
|---|---|---|
| \`background-color\` | \`-fx-background-color\` | Fond |
| \`color\` | \`-fx-text-fill\` | Couleur du texte |
| \`font-size\` | \`-fx-font-size\` | Taille de police |
| \`padding\` | \`-fx-padding\` | Marge interne |
| \`border-color\` | \`-fx-border-color\` | Bordure |
| \`border-radius\` | \`-fx-background-radius\` | Arrondi du fond |
| \`font-weight\` | \`-fx-font-weight\` | Graisse |
| \`opacity\` | \`-fx-opacity\` | Transparence |

Les valeurs acceptent les couleurs nommées (\`white\`, \`transparent\`), hexadécimales (\`#2ecc71\`), \`rgb()\`/\`rgba()\`, et les tailles en \`px\` ou \`em\`.

## Sélecteurs et spécificité

| Sélecteur | Exemple | Cible |
|---|---|---|
| Type | \`Button\` | Tous les boutons |
| Classe | \`.button\` | Nœuds avec \`styleClass\` \`button\` |
| Identifiant | \`#btnValider\` | Nœud avec \`setId("btnValider")\` |
| Pseudo-classe | \`.button:hover\` | Bouton survolé |
| Descendant | \`VBox .button\` | Boutons dans un \`VBox\` |
| Multiple | \`.button.primary\` | Les deux classes |

La **spécificité** se calcule comme sur le web : identifiants > classes et pseudo-classes > types. À spécificité égale, la **dernière** règle déclarée gagne. Le style **inline** (\`setStyle\`) est prioritaire sur les feuilles.

\`\`\`css
/* theme.css */
.root {
    -fx-font-family: "Segoe UI", sans-serif;
    -fx-font-size: 14px;
}

.button {
    -fx-padding: 8px 16px;
    -fx-background-radius: 6px;
    -fx-cursor: hand;
}

#btnValider {
    -fx-background-color: #2ecc71;
    -fx-text-fill: white;
}

#btnValider:hover {
    -fx-background-color: #1e8449;
}

.titre {
    -fx-font-size: 20px;
    -fx-font-weight: bold;
    -fx-text-fill: #2c3e50;
}
\`\`\`

## Appliquer une feuille de style

\`\`\`java
Scene scene = new Scene(racine, 640, 480);
scene.getStylesheets().add(getClass().getResource("/css/theme.css").toExternalForm());

Button valider = new Button("Valider");
valider.setId("btnValider");                 // #btnValider
valider.getStyleClass().add("primary");      // .primary
valider.setStyle("-fx-font-size: 16px;");    // inline, prioritaire
\`\`\`

\`styleClass\` est une **liste** : un nœud peut cumuler \`.button\`, \`.primary\`, \`.danger\`. \`setStyle\` est réservé aux ajustements dynamiques ponctuels ; pour un thème complet, utilisez une feuille externe.

## Ressources, images et polices

Les ressources (CSS, images, FXML, polices) se chargent depuis le **classpath** avec \`getResource\`, jamais avec un chemin absolu du disque :

\`\`\`java
Image logo = new Image(getClass().getResourceAsStream("/images/logo.png"));
Font police = Font.loadFont(getClass().getResourceAsStream("/fonts/Inter.ttf"), 14);
\`\`\`

Pour changer de thème à l’exécution, remplacez le contenu de \`scene.getStylesheets()\` : c’est la base des thèmes clair/sombre.

:::exam CSS JavaFX
- Le préfixe **\`-fx-\`** est obligatoire : \`background-color\` est ignoré, \`-fx-background-color\` fonctionne.
- \`.button\` est la classe par défaut des \`Button\` ; \`Button\` cible le **type**.
- \`:hover\`, \`:pressed\`, \`:focused\`, \`:disabled\` sont des **pseudo-classes** d’état.
- Une feuille de style s’ajoute à la **\`Scene\`** (ou au \`Parent\`), pas à la \`Stage\`.
- \`setId\` alimente \`#id\`, \`getStyleClass().add\` alimente \`.classe\`.
- Les images et CSS doivent être dans \`src/main/resources\` pour être empaquetés dans le JAR.
:::

:::piege Priorités et oublis
\`setStyle\` écrase les règles de la feuille pour la propriété concernée : un \`-fx-background-color\` inline empêchera \`:hover\` de changer le fond. De même, une règle \`#id\` bat \`.classe:hover\` (un identifiant pèse plus lourd). Si un style ne s’applique pas, inspectez la spécificité avant de tout mettre en inline.
:::

:::astuce Thèmes réutilisables
Définissez les couleurs dans \`.root\` avec des propriétés personnalisées (\`-fx-base\`, ou des \`LOOKUP\` via \`-fx-background-color: -mon-accent;\`), puis déclinez deux feuilles \`clair.css\` / \`sombre.css\`. Toute l’application change d’apparence sans toucher au code Java.
:::
`,
      examples: [
        {
          id: 'ch8-css-demo',
          title: 'Moteur CSS simplifié : sélecteurs, spécificité et styles calculés',
          code: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

public class Main {

    static class Node {
        final String type;
        final String id;
        final Set<String> classes = new LinkedHashSet<>();
        Node parent;
        boolean survole;
        boolean focus;

        Node(String type, String id, String... classes) {
            this.type = type;
            this.id = id;
            for (String c : classes) this.classes.add(c);
        }

        Node dans(Node parent) { this.parent = parent; return this; }

        String etiquette() {
            StringBuilder sb = new StringBuilder(type);
            if (id != null) sb.append("#").append(id);
            for (String c : classes) sb.append(".").append(c);
            if (survole) sb.append(":hover");
            if (focus) sb.append(":focus");
            return sb.toString();
        }
    }

    static class Composant {
        String type;
        String id;
        final Set<String> classes = new LinkedHashSet<>();
        String pseudo;
    }

    static class Regle {
        final String selecteur;
        final List<Composant> composants = new ArrayList<>();
        final int ids;
        final int classes;
        final int types;
        final Map<String, String> declarations = new LinkedHashMap<>();

        Regle(String selecteur, int ids, int classes, int types, String... decls) {
            this.selecteur = selecteur;
            this.ids = ids;
            this.classes = classes;
            this.types = types;
            for (String d : decls) {
                int i = d.indexOf(':');
                declarations.put(d.substring(0, i).trim(), d.substring(i + 1).trim());
            }
        }
    }

    static Regle parse(String selecteur, String... decls) {
        int ids = 0, classes = 0, types = 0;
        List<Composant> comps = new ArrayList<>();
        for (String partie : selecteur.trim().split("\\\\s+")) {
            Composant c = new Composant();
            String reste = partie;
            int p = reste.indexOf(':');
            if (p >= 0) {
                c.pseudo = reste.substring(p + 1);
                reste = reste.substring(0, p);
                classes++;
            }
            int i = 0;
            while (i < reste.length() && Character.isLetter(reste.charAt(i))) i++;
            if (i > 0) {
                c.type = reste.substring(0, i);
                types++;
            }
            while (i < reste.length()) {
                char ch = reste.charAt(i);
                int j = i + 1;
                while (j < reste.length() && (Character.isLetterOrDigit(reste.charAt(j)) || reste.charAt(j) == '-' || reste.charAt(j) == '_')) j++;
                if (ch == '#') {
                    c.id = reste.substring(i + 1, j);
                    ids++;
                } else if (ch == '.') {
                    c.classes.add(reste.substring(i + 1, j));
                    classes++;
                }
                i = j;
            }
            comps.add(c);
        }
        Regle r = new Regle(selecteur, ids, classes, types, decls);
        r.composants.addAll(comps);
        return r;
    }

    static boolean correspond(Composant c, Node n) {
        if (c.type != null && !c.type.equals(n.type)) return false;
        if (c.id != null && !c.id.equals(n.id)) return false;
        if (!n.classes.containsAll(c.classes)) return false;
        if ("hover".equals(c.pseudo) && !n.survole) return false;
        if ("focused".equals(c.pseudo) && !n.focus) return false;
        if ("pressed".equals(c.pseudo) && !n.survole) return false;
        return true;
    }

    static boolean correspondre(List<Composant> comps, int index, Node n) {
        if (index < 0) return true;
        if (n == null) return false;
        if (!correspond(comps.get(index), n)) return false;
        if (index == 0) return true;
        Node ancetre = n.parent;
        while (ancetre != null) {
            if (correspond(comps.get(index - 1), ancetre) && correspondre(comps, index - 1, ancetre)) return true;
            ancetre = ancetre.parent;
        }
        return false;
    }

    static boolean correspondre(Regle r, Node n) {
        return correspondre(r.composants, r.composants.size() - 1, n);
    }

    static int comparerSpecificite(Regle a, Regle b) {
        if (a.ids != b.ids) return Integer.compare(a.ids, b.ids);
        if (a.classes != b.classes) return Integer.compare(a.classes, b.classes);
        return Integer.compare(a.types, b.types);
    }

    static void resoudre(Node n, List<Regle> regles) {
        List<Regle> applicables = new ArrayList<>();
        for (Regle r : regles) if (correspondre(r, n)) applicables.add(r);
        applicables.sort(Main::comparerSpecificite);

        Map<String, String> style = new TreeMap<>();
        Map<String, Regle> origine = new TreeMap<>();
        for (Regle r : applicables) {
            for (Map.Entry<String, String> d : r.declarations.entrySet()) {
                style.put(d.getKey(), d.getValue());
                origine.put(d.getKey(), r);
            }
        }

        System.out.println("Noeud " + n.etiquette());
        for (Map.Entry<String, String> e : style.entrySet()) {
            Regle r = origine.get(e.getKey());
            System.out.printf("  %-22s = %-12s <- %s (%d-%d-%d)%n",
                    e.getKey(), e.getValue(), r.selecteur, r.ids, r.classes, r.types);
        }
        System.out.println();
    }

    public static void main(String[] args) {
        List<Regle> feuille = new ArrayList<>();
        feuille.add(parse("Button", "-fx-font-size: 14px", "-fx-text-fill: #333333"));
        feuille.add(parse(".button", "-fx-padding: 8px 16px", "-fx-background-radius: 6px"));
        feuille.add(parse("#btnValider", "-fx-background-color: #2ecc71", "-fx-text-fill: white"));
        feuille.add(parse(".button:hover", "-fx-background-color: #27ae60"));
        feuille.add(parse("#btnValider:hover", "-fx-background-color: #1e8449"));
        feuille.add(parse("VBox .button", "-fx-font-weight: bold"));

        Node racine = new Node("VBox", "racine");
        Node valider = new Node("Button", "btnValider", "button", "primary").dans(racine);
        valider.survole = true;
        Node annuler = new Node("Button", "btnAnnuler", "button", "secondaire").dans(racine);

        System.out.println("Feuille : theme.css (" + feuille.size() + " regles)");
        System.out.println("Selecteurs : Button | .button | #btnValider | .button:hover | #btnValider:hover | VBox .button");
        System.out.println();

        resoudre(valider, feuille);
        resoudre(annuler, feuille);
    }
}
`,
          expected: `Feuille : theme.css (6 regles)
Selecteurs : Button | .button | #btnValider | .button:hover | #btnValider:hover | VBox .button

Noeud Button#btnValider.button.primary:hover
  -fx-background-color   = #1e8449      <- #btnValider:hover (1-1-0)
  -fx-background-radius  = 6px          <- .button (0-1-0)
  -fx-font-size          = 14px         <- Button (0-0-1)
  -fx-font-weight        = bold         <- VBox .button (0-1-1)
  -fx-padding            = 8px 16px     <- .button (0-1-0)
  -fx-text-fill          = white        <- #btnValider (1-0-0)

Noeud Button#btnAnnuler.button.secondaire
  -fx-background-radius  = 6px          <- .button (0-1-0)
  -fx-font-size          = 14px         <- Button (0-0-1)
  -fx-font-weight        = bold         <- VBox .button (0-1-1)
  -fx-padding            = 8px 16px     <- .button (0-1-0)
  -fx-text-fill          = #333333      <- Button (0-0-1)

`,
          note: 'Simulation en Java pur d’un moteur de feuille de style : analyse des sélecteurs (`Button`, `.button`, `#id`, `:hover`, descendant `VBox .button`), calcul de spécificité (id, classe/pseudo-classe, type) et résolution des déclarations `-fx-…`. Le vrai CSS est chargé par `scene.getStylesheets().add(...)` ; l’exemple montre pourquoi `#btnValider:hover` bat `.button:hover`.'
        }
      ]
    },
    {
      id: 'ch8-taches',
      title: 'Tâches de fond et thread JavaFX : Task, Service et Platform.runLater',
      content: `## La règle d’or : ne jamais bloquer le thread FX

Le thread JavaFX dessine l’interface et distribue les événements. Si vous y exécutez un calcul long, un accès réseau ou un \`Thread.sleep\`, la fenêtre **gèle** (le système affiche « Ne répond pas »). Deux règles :

1. **Jamais de traitement long** sur le thread FX.
2. **Jamais toucher aux nœuds** depuis un autre thread.

La communication se fait dans un seul sens : le worker publie des mises à jour via \`Platform.runLater\`, ou mieux via \`Task\`/\`Service\` qui le font pour vous.

\`\`\`diagram
Thread FX                    Thread de fond (Task)
   │  task = new Task<>()          │
   │  new Thread(task).start() ───▶│ call() : calcul long
   │                              │ updateProgress(0.5)
   │  ◀── Platform.runLater ──────│ updateMessage("50 %")
   │  ProgressBar se met à jour    │
   │  onSucceeded : résultat       │ return valeur
\`\`\`

## Platform.runLater

\`Platform.runLater(Runnable)\` place une tâche dans la **file d’événements** du thread FX. Elle s’exécute dès que le thread est libre, dans l’ordre d’arrivée.

\`\`\`java
new Thread(() -> {
    String donnees = lireFichier();          // long, hors thread FX
    Platform.runLater(() -> label.setText(donnees)); // retour sur le thread FX
}).start();
\`\`\`

## Task<T>

\`Task<T>\` est un \`FutureTask\` observable conçu pour JavaFX :

| Élément | Rôle |
|---|---|
| \`call()\` | Calcul exécuté sur le thread de fond (à redéfinir) |
| \`updateProgress(double)\` | Met à jour \`progressProperty\` (0.0 à 1.0) |
| \`updateMessage(String)\` | Met à jour \`messageProperty\` |
| \`updateValue(T)\` | Met à jour \`valueProperty\` (intermédiaire) |
| \`getState()\` | \`READY\`, \`RUNNING\`, \`SUCCEEDED\`, \`FAILED\`, \`CANCELLED\` |
| \`cancel()\` / \`isCancelled()\` | Demande d’annulation coopérative |
| \`setOnSucceeded\` / \`setOnFailed\` | Callbacks sur le thread FX |
| \`progressProperty()\` | Se **lie** à une \`ProgressBar\` |

\`\`\`java
Task<Long> tache = new Task<>() {
    @Override
    protected Long call() throws Exception {
        updateMessage("Analyse…");
        long total = 0;
        for (int i = 1; i <= 100; i++) {
            if (isCancelled()) break;       // annulation coopérative
            total += i;
            updateProgress(i, 100);         // surcharge (valeur, max)
            Thread.sleep(20);               // simulation d'un traitement
        }
        return total;
    }
};

progressBar.progressProperty().bind(tache.progressProperty());
label.textProperty().bind(tache.messageProperty());
tache.setOnSucceeded(e -> resultat.setText("Total : " + tache.getValue()));
tache.setOnFailed(e -> erreur.setText(tache.getException().getMessage()));
new Thread(tache, "calcul-thread").start();
\`\`\`

## Service<T>

\`Service<T>\` encapsule une \`Task\` et permet de la **relancer** (\`restart()\`), de la **réinitialiser** (\`reset()\`) et d’exposer ses propriétés (\`stateProperty\`, \`progressProperty\`, \`valueProperty\`). Il gère la création d’un nouveau \`Task\` à chaque exécution.

\`\`\`java
public class ImportService extends Service<Void> {
    @Override
    protected Task<Void> createTask() {
        return new Task<>() {
            @Override
            protected Void call() throws Exception {
                for (int i = 0; i < 10; i++) {
                    updateProgress(i, 10);
                    importerLigne(i);
                }
                return null;
            }
        };
    }
}

ImportService service = new ImportService();
progressBar.progressProperty().bind(service.progressProperty());
bouton.setOnAction(e -> service.restart());
\`\`\`

:::exam Task et threads
- \`updateProgress\`, \`updateMessage\`, \`updateValue\` sont **thread-safe** : appelables depuis \`call()\`.
- Les callbacks \`setOnSucceeded\`/\`setOnFailed\` s’exécutent sur le **thread FX** : on peut y modifier l’interface.
- \`Task\` implémente \`Runnable\` : on l’exécute avec \`new Thread(task).start()\` (ou un \`ExecutorService\`).
- \`cancel()\` ne tue pas le thread : le code doit tester \`isCancelled()\` et s’arrêter.
- \`progressProperty\` se lie directement à \`ProgressBar.progressProperty()\`.
- Une exception dans \`call()\` passe l’état à \`FAILED\` ; \`getException()\` la récupère.
:::

:::piege Erreurs fréquentes
- Appeler \`updateMessage\` depuis le thread FX ou depuis un autre objet que la \`Task\` : perte de la file interne.
- Mettre \`Thread.sleep\` dans un handler \`setOnAction\` : l’interface gèle.
- Modifier \`table.getItems()\` depuis le worker : \`IllegalStateException\` ou corruption ; passez par \`Platform.runLater\`.
- Créer un \`Task\` et appeler \`run()\` sur le thread FX : le calcul bloque l’interface.
:::

:::astuce Threads démons
Les threads de \`Task\` ne sont pas démons par défaut : une application peut ne pas se fermer. Utilisez un \`ExecutorService\` avec des threads démons, ou appelez \`Platform.exit()\` dans \`stop()\`. Pour les opérations d’E/S, préférez \`CompletableFuture\` + \`Platform.runLater\` si vous n’avez pas besoin des propriétés de \`Task\`.
:::
`,
      examples: [
        {
          id: 'ch8-taches-demo',
          title: 'Task simulée : progression, messages et file Platform.runLater',
          code: `import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;

public class Main {

    enum Etat { READY, RUNNING, SUCCEEDED, FAILED, CANCELLED }

    // File "Platform.runLater" : le worker y depose, le thread FX la vide
    static final Queue<Runnable> fileFx = new ConcurrentLinkedQueue<>();

    static void runLater(Runnable r) { fileFx.add(r); }

    static void viderFileFx() {
        Runnable r;
        while ((r = fileFx.poll()) != null) r.run();
    }

    static class Tache<T> implements Runnable {
        private final String nom;
        private Etat etat = Etat.READY;
        private T valeur;
        private double progression;
        private volatile boolean annulee;
        private String message = "";

        Tache(String nom) { this.nom = nom; }

        protected T call() throws Exception { return null; }

        void updateProgress(double p) {
            progression = p;
            runLater(() -> System.out.printf("[Platform.runLater] %s : progression %.0f%%%n", nom, p * 100));
        }

        void updateMessage(String m) {
            message = m;
            runLater(() -> System.out.println("[Platform.runLater] " + nom + " : message = \\"" + m + "\\""));
        }

        void updateValue(T v) {
            valeur = v;
            runLater(() -> System.out.println("[Platform.runLater] " + nom + " : valeur = " + v));
        }

        void cancel() { annulee = true; }
        boolean isCancelled() { return annulee; }
        Etat getState() { return etat; }
        T getValue() { return valeur; }
        double getProgress() { return progression; }
        String getMessage() { return message; }

        public void run() {
            etat = Etat.RUNNING;
            runLater(() -> System.out.println("[Platform.runLater] " + nom + " : etat = RUNNING"));
            try {
                T resultat = call();
                if (annulee) {
                    etat = Etat.CANCELLED;
                    runLater(() -> System.out.println("[Platform.runLater] " + nom + " : etat = CANCELLED"));
                } else {
                    updateValue(resultat);
                    updateProgress(1.0);
                    etat = Etat.SUCCEEDED;
                    runLater(() -> System.out.println("[Platform.runLater] " + nom + " : etat = SUCCEEDED"));
                }
            } catch (Exception e) {
                etat = Etat.FAILED;
                updateMessage("Echec : " + e.getMessage());
                runLater(() -> System.out.println("[Platform.runLater] " + nom + " : etat = FAILED (" + e.getMessage() + ")"));
            }
        }
    }

    static class TacheSommeCarres extends Tache<Long> {
        private final int n;

        TacheSommeCarres(int n) {
            super("sommeCarres");
            this.n = n;
        }

        protected Long call() throws Exception {
            updateMessage("Analyse des donnees");
            long somme = 0;
            for (int i = 1; i <= n; i++) {
                somme += (long) i * i;
                if (i % 3 == 0) {
                    updateProgress((double) i / n);
                    updateMessage("Etape " + i + "/" + n);
                }
                Thread.sleep(1);
            }
            return somme;
        }
    }

    static class TacheEchouee extends Tache<String> {
        TacheEchouee() { super("import"); }

        protected String call() throws Exception {
            updateProgress(0.5);
            throw new IllegalStateException("fichier introuvable");
        }
    }

    public static void main(String[] args) throws Exception {
        System.out.println("[Thread JavaFX] ProgressBar liee a progressProperty : 0%");

        TacheSommeCarres tache = new TacheSommeCarres(10);
        Thread worker = new Thread(tache, "worker-1");
        worker.start();
        worker.join();

        System.out.println("[Thread JavaFX] file FX videe apres join :");
        viderFileFx();
        System.out.println("[Thread JavaFX] ProgressBar : " + (int) (tache.getProgress() * 100) + "%");
        System.out.println("[Thread JavaFX] resultat final : " + tache.getValue() + " (etat " + tache.getState() + ")");

        System.out.println();

        TacheEchouee importation = new TacheEchouee();
        Thread worker2 = new Thread(importation, "worker-2");
        worker2.start();
        worker2.join();
        viderFileFx();
        System.out.println("[Thread JavaFX] importation : etat " + importation.getState()
                + ", message = \\"" + importation.getMessage() + "\\"");
    }
}
`,
          expected: `[Thread JavaFX] ProgressBar liee a progressProperty : 0%
[Thread JavaFX] file FX videe apres join :
[Platform.runLater] sommeCarres : etat = RUNNING
[Platform.runLater] sommeCarres : message = "Analyse des donnees"
[Platform.runLater] sommeCarres : progression 30%
[Platform.runLater] sommeCarres : message = "Etape 3/10"
[Platform.runLater] sommeCarres : progression 60%
[Platform.runLater] sommeCarres : message = "Etape 6/10"
[Platform.runLater] sommeCarres : progression 90%
[Platform.runLater] sommeCarres : message = "Etape 9/10"
[Platform.runLater] sommeCarres : valeur = 385
[Platform.runLater] sommeCarres : progression 100%
[Platform.runLater] sommeCarres : etat = SUCCEEDED
[Thread JavaFX] ProgressBar : 100%
[Thread JavaFX] resultat final : 385 (etat SUCCEEDED)

[Platform.runLater] import : etat = RUNNING
[Platform.runLater] import : progression 50%
[Platform.runLater] import : message = "Echec : fichier introuvable"
[Platform.runLater] import : etat = FAILED (fichier introuvable)
[Thread JavaFX] importation : etat FAILED, message = "Echec : fichier introuvable"
`,
          note: 'Simulation en Java pur d’une `Task<T>` : un thread worker exécute `call()`, publie `updateMessage`, `updateProgress`, `updateValue`, et le thread « JavaFX » vide la file `Platform.runLater` après `join()`. La sortie est déterministe ; le vrai code `Task`/`Service` avec `progressProperty().bind(...)` est dans la leçon.'
        }
      ]
    }
  ]
});
