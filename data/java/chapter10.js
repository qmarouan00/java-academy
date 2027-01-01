window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch10',
  number: 10,
  title: 'JavaFX',
  duration: '4 h 00',
  description: 'Développer des applications modernes avec JavaFX (OpenJFX) : les 7 modules, configuration SDK et Maven, cycle de vie Application/Stage/Scene, Scene Graph, conteneurs et EventHandler, FXML et Scene Builder, Properties et Bindings, TableView, Task/Platform.runLater et projet GestionUniversitaire JavaFX.',
  topics: [
    {
      id: 'ch10-presentation-architecture-javafx',
      title: 'Architecture modulaire OpenJFX (7 modules) et configuration projet',
      content: `## L'essentiel

- **JavaFX** (Sun → Oracle → **OpenJFX**) est le **successeur moderne** de Swing et AWT, avec séparation claire entre la **vue déclarative** (**FXML** + **CSS**, générée via **Scene Builder**) et la **logique Java** (contrôleurs et événements).
- JavaFX est découpé en **7 modules** : \`javafx.base\`, \`javafx.controls\`, \`javafx.fxml\`, \`javafx.graphics\`, \`javafx.media\`, \`javafx.swing\`, \`javafx.web\`.
- Depuis **Java 11**, JavaFX n’est plus inclus par défaut dans le JDK : on le configure soit via le **SDK Gluon OpenJFX** avec les options JVM \`--module-path\` et \`--add-modules\`, soit via **Maven** (\`org.openjfx:javafx-controls\`, \`javafx-fxml\` et \`javafx-maven-plugin\`).

:::analogie En mots simples : 7 briques Lego empilées
Au lieu d’imposer un gros bloc unique, JavaFX est découpé en **7 briques indépendantes**. Vous n’embarquez que ce dont vous avez besoin : dans *Gestion Universitaire*, \`javafx.controls\` + \`javafx.fxml\` suffisent, car ils tirent automatiquement \`javafx.graphics\` et \`javafx.base\` dessous.
:::

\`\`\`diagram
type: tree
- javafx.base [muted] :: Properties, Bindings, ObservableList
  - javafx.graphics [accent] :: Application, Stage, Scene, Scene Graph, CSS
    - javafx.controls [green] :: Button, TextField, TableView, Alert
      - javafx.web :: WebView, HTMLEditor
    - javafx.fxml [green] :: FXMLLoader, @FXML
    - javafx.media :: Audio / Vidéo
    - javafx.swing :: Pont Swing ↔ JavaFX
\`\`\`

## Les 7 modules de JavaFX (CH10 slide 8)

| Module | Rôle principal | Dépend de |
|---|---|---|
| **\`javafx.base\`** | API de base : collections observables (\`ObservableList\`), \`Property\`, \`Binding\`, événements | : |
| **\`javafx.graphics\`** | \`Application\`, \`Stage\`, \`Scene\`, *Scene Graph*, layouts, CSS, animations, 2D/3D | \`javafx.base\` |
| **\`javafx.controls\`** | Contrôles UI : \`Button\`, \`Label\`, \`TextField\`, \`ComboBox\`, \`TableView\`, \`Alert\` | \`javafx.graphics\` |
| **\`javafx.fxml\`** | Langage **FXML** (\`FXMLLoader\`, annotation \`@FXML\`) pour séparer vue XML et contrôleur | \`javafx.graphics\` |
| **\`javafx.media\`** | Lecture audio et vidéo (\`Media\`, \`MediaPlayer\`, \`MediaView\`) | \`javafx.graphics\` |
| **\`javafx.swing\`** | Interopérabilité Swing ↔ JavaFX (\`JFXPanel\`, \`SwingNode\`) | \`javafx.graphics\` |
| **\`javafx.web\`** | Affichage de contenu Web basé sur WebKit (\`WebView\`, \`HTMLEditor\`) | \`javafx.controls\`, \`javafx.media\` |

## Configurer un projet JavaFX (2 méthodes du cours)

### 1. Configuration SDK OpenJFX (IntelliJ / ligne de commande : CH10 slides 12–24)

Après installation du JDK, du **JavaFX SDK** (Gluon) et de **Scene Builder**, on ajoute les options JVM (VM Options) :

\`\`\`bash
--module-path "/path/to/javafx-sdk-21/lib" --add-modules javafx.controls,javafx.fxml
\`\`\`

### 2. Configuration Maven (projet \`GestionUniversitaire_JavaFX\` : TD5 V3)

\`\`\`xml
<properties>
    <maven.compiler.release>17</maven.compiler.release>
    <javafx.version>21.0.2</javafx.version>
</properties>
<dependencies>
    <dependency>
        <groupId>org.openjfx</groupId>
        <artifactId>javafx-controls</artifactId>
        <version>\${javafx.version}</version>
    </dependency>
    <dependency>
        <groupId>org.openjfx</groupId>
        <artifactId>javafx-fxml</artifactId>
        <version>\${javafx.version}</version>
    </dependency>
</dependencies>
\`\`\`

On lance ensuite l’application avec \`mvn javafx:run\` via \`org.openjfx:javafx-maven-plugin\`.

:::exam À connaître par cœur
1. Les **7 modules** JavaFX et au minimum le rôle de \`javafx.base\`, \`javafx.graphics\`, \`javafx.controls\` et \`javafx.fxml\`.
2. Les deux options JVM indispensables hors Maven : **\`--module-path\`** et **\`--add-modules javafx.controls,javafx.fxml\`**.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 10, *Architecture modulaire OpenJFX*, slides 1–24 & TD5 V3.
- [OpenJFX : Getting Started with JavaFX (SDK & Maven)](https://openjfx.io/openjfx-docs/)
- [Gluon : Scene Builder (éditeur visuel FXML)](https://gluonhq.com/products/scene-builder/)
:::

:::source Support officiel · CH10 JavaFX (Diapos 6, 30 & 35)
- assets/java/cours/ch10-p06-javafx.webp | Diapo 6 : Présentation de JavaFX
- assets/java/cours/ch10-p30-layouts.webp | Diapo 30 : Containers et Layouts JavaFX
- assets/java/cours/ch10-p35-fxml.webp | Diapo 35 : Scene Builder et fichiers FXML
:::`,
      examples: [
        {
          id: 'ch10-modules-openjfx',
          title: 'Résolveur des dépendances transitives des 7 modules OpenJFX',
          code: `import java.util.*;

public class Main {
    static final Map<String, List<String>> DEPS = new LinkedHashMap<>();
    static {
        DEPS.put("javafx.base", List.of());
        DEPS.put("javafx.graphics", List.of("javafx.base"));
        DEPS.put("javafx.controls", List.of("javafx.graphics"));
        DEPS.put("javafx.fxml", List.of("javafx.graphics"));
        DEPS.put("javafx.media", List.of("javafx.graphics"));
        DEPS.put("javafx.swing", List.of("javafx.graphics"));
        DEPS.put("javafx.web", List.of("javafx.controls", "javafx.media"));
    }

    static Set<String> resoudre(List<String> demandes) {
        Set<String> resolus = new LinkedHashSet<>();
        Deque<String> pile = new ArrayDeque<>(demandes);
        while (!pile.isEmpty()) {
            String m = pile.pop();
            if (resolus.add(m)) {
                for (String d : DEPS.getOrDefault(m, List.of())) pile.push(d);
            }
        }
        return resolus;
    }

    public static void main(String[] args) {
        List<String> projetFst = List.of("javafx.controls", "javafx.fxml");
        List<String> projetWeb = List.of("javafx.web", "javafx.fxml");

        System.out.println("VM Options (GestionUniversitaire) :");
        System.out.println("  --module-path \\"/opt/javafx-sdk-21/lib\\" --add-modules " + String.join(",", projetFst));
        System.out.println("  Modules chargés (transitifs) : " + resoudre(projetFst));

        System.out.println("Projet avec WebView + FXML :");
        System.out.println("  Modules chargés (transitifs) : " + resoudre(projetWeb));
    }
}
`,
          expected: `VM Options (GestionUniversitaire) :
  --module-path "/opt/javafx-sdk-21/lib" --add-modules javafx.controls,javafx.fxml
  Modules chargés (transitifs) : [javafx.controls, javafx.graphics, javafx.base, javafx.fxml]
Projet avec WebView + FXML :
  Modules chargés (transitifs) : [javafx.web, javafx.media, javafx.graphics, javafx.base, javafx.controls, javafx.fxml]
`,
          note: 'Illustre l’arbre de dépendances entre les 7 modules OpenJFX : demander `javafx.controls,javafx.fxml` tire automatiquement `javafx.graphics` et `javafx.base`.'
        }
      ]
    },
    {
      id: 'ch10-application-stage-scene',
      title: 'Cycle de vie Application, Stage, Scene et Scene Graph',
      content: `## L'essentiel

- Les **3 classes de base** de toute application JavaFX (CH10 slide 29) sont :
  1. **\`javafx.application.Application\`** : classe principale (point d’entrée \`start(Stage)\`, lancée par \`Application.launch(args)\`).
  2. **\`javafx.stage.Stage\`** : la **fenêtre** du système d’exploitation (titre, icône, taille, \`show()\`).
  3. **\`javafx.scene.Scene\`** : le **contenu** affiché dans le \`Stage\`, construit autour d’une racine (**\`root\`**) du **Scene Graph**.
- Le **cycle de vie** suit exactement 4 étapes : \`main()\` appelle \`launch(args)\` → \`init()\` (initialisations hors UI) → \`start(Stage primaryStage)\` (sur le *JavaFX Application Thread*) → \`stop()\` (libération des ressources à la fermeture).

:::analogie En mots simples : la métaphore du théâtre
- **\`Stage\`** = la **salle / scène physique** (la fenêtre sur votre bureau).
- **\`Scene\`** = le **décor** affiché à un instant T (écran Login, puis écran Admin : on change de décor sur la même scène).
- **\`Scene Graph\`** = l’**arbre des éléments du décor** (\`BorderPane\` contient \`VBox\`, qui contient \`Label\` et \`Button\`).
:::

## Hiérarchie du Scene Graph

\`\`\`diagram
type: tree
- Stage ("GESTION UNIVERSITAIRE - FS Tétouan") [accent] :: Fenêtre principale
  - Scene (900 × 680) [green] :: Scène active
    - BorderPane (root : Parent/Pane) :: Racine du Scene Graph
      - top : VBox :: ImageView (logo), Label (titre)
      - center : GridPane :: Label, TextField, PasswordField, ComboBox, Button
      - bottom : Label :: "Faculté des Sciences - Tétouan"
\`\`\`

### Classe \`MainApp.java\` réelle du projet FS Tétouan

\`\`\`java
package ma.uae.gestion;

import javafx.application.Application;
import javafx.fxml.FXMLLoader;
import javafx.scene.Scene;
import javafx.stage.Stage;

public class MainApp extends Application {
    @Override
    public void start(Stage primaryStage) throws Exception {
        FXMLLoader loader = new FXMLLoader(getClass().getResource("/fxml/login.fxml"));
        Scene scene = new Scene(loader.load(), 900, 680);

        primaryStage.setTitle("GESTION UNIVERSITAIRE - FS Tétouan");
        primaryStage.setScene(scene);
        primaryStage.show();
    }

    public static void main(String[] args) {
        launch(args); // initialise JavaFX puis appelle init() et start(primaryStage)
    }
}
\`\`\`

## Comparaison rapide : métaphore du théâtre

| Concept JavaFX | Métaphore | Équivalent Swing |
|---|---|---|
| \`Application\` | La troupe / le cycle du spectacle | Classe avec \`main()\` |
| \`Stage\` | La scène physique / la fenêtre | \`JFrame\` / \`JDialog\` |
| \`Scene\` | Un décor affiché à un instant donné | \`ContentPane\` |
| \`Node\` (\`Pane\`, \`Control\`) | Les éléments du décor (arbre *Scene Graph*) | \`JPanel\`, \`JButton\`, \`JLabel\` |

:::piege Ne jamais instancier Application ou appeler start() soi-même !
Pour démarrer JavaFX, \`main()\` doit appeler **\`launch(args)\`**. C’est le runtime JavaFX qui crée le *JavaFX Application Thread*, instancie votre classe, appelle \`init()\`, crée le \`primaryStage\` et appelle \`start(primaryStage)\`.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 10, *Application, Stage, Scene & Scene Graph*, slides 25–29 & \`MainApp.java\`.
- [OpenJFX Javadoc : javafx.application.Application](https://openjfx.io/javadoc/21/javafx.graphics/javafx/application/Application.html)
:::`,
      examples: [
        {
          id: 'ch10-cycle-vie-scenegraph',
          title: 'Simulation du cycle de vie Application et construction du Scene Graph',
          code: `import java.util.*;

public class Main {
    static class Node {
        final String type, texte;
        final List<Node> children = new ArrayList<>();
        Node(String type, String texte) { this.type = type; this.texte = texte; }
        Node add(Node n) { children.add(n); return this; }
        void printTree(String indent) {
            System.out.println(indent + type + (texte.isEmpty() ? "" : " [" + texte + "]"));
            for (Node c : children) c.printTree(indent + "  ");
        }
    }

    static class Scene {
        final Node root; final int w, h;
        Scene(Node root, int w, int h) { this.root = root; this.w = w; this.h = h; }
    }

    static class Stage {
        String title; Scene scene;
        void setTitle(String t) { this.title = t; }
        void setScene(Scene s) { this.scene = s; }
        void show() {
            System.out.println("[FX-Thread] Stage.show() -> \\"" + title + "\\" (" + scene.w + "x" + scene.h + ")");
            scene.root.printTree("  ");
        }
    }

    static abstract class ApplicationSim {
        void init() {}
        abstract void start(Stage primaryStage);
        void stop() {}
        final void launch() {
            System.out.println("[Runtime] Application.launch()");
            init();
            Stage primary = new Stage();
            start(primary);
            stop();
        }
    }

    static class MainApp extends ApplicationSim {
        @Override void init() { System.out.println("[Launcher] init() : chargement configuration DBFSTetouan"); }
        @Override void start(Stage stage) {
            Node root = new Node("BorderPane", "root")
                .add(new Node("VBox", "top").add(new Node("Label", "GESTION UNIVERSITAIRE - FS TÉTOUAN")))
                .add(new Node("GridPane", "center")
                    .add(new Node("TextField", "txtLogin"))
                    .add(new Node("PasswordField", "txtPassword"))
                    .add(new Node("Button", "Se connecter")));
            stage.setTitle("GESTION UNIVERSITAIRE - FS Tétouan");
            stage.setScene(new Scene(root, 900, 680));
            stage.show();
        }
        @Override void stop() { System.out.println("[FX-Thread] stop() : fermeture propre de l'application"); }
    }

    public static void main(String[] args) {
        new MainApp().launch();
    }
}
`,
          expected: `[Runtime] Application.launch()
[Launcher] init() : chargement configuration DBFSTetouan
[FX-Thread] Stage.show() -> "GESTION UNIVERSITAIRE - FS Tétouan" (900x680)
  BorderPane [root]
    VBox [top]
      Label [GESTION UNIVERSITAIRE - FS TÉTOUAN]
    GridPane [center]
      TextField [txtLogin]
      PasswordField [txtPassword]
      Button [Se connecter]
[FX-Thread] stop() : fermeture propre de l'application
`,
          note: 'Met en évidence l’ordre immuable du cycle de vie (`launch -> init -> start -> stop`) et la structure arborescente du *Scene Graph* (`Stage -> Scene -> root -> Nodes`).'
        }
      ]
    },
    {
      id: 'ch10-layouts-widgets-evenements',
      title: 'Conteneurs (Layouts), widgets JavaFX et EventHandler',
      content: `## L'essentiel

- Les conteneurs de mise en page héritent de **\`javafx.scene.layout.Pane\`** : \`HBox\` (ligne horizontale), \`VBox\` (colonne verticale), \`BorderPane\` (5 zones), \`GridPane\` (grille), \`StackPane\` (empilement), \`FlowPane\`, \`AnchorPane\`.
- On ajoute des composants à un conteneur via **\`container.getChildren().add(widget)\`** (ou \`addAll(...)\`).
- Les widgets (\`javafx.scene.control.*\`) comme \`Button\`, \`TextField\`, \`PasswordField\`, \`ComboBox\`, \`RadioButton\` (+ \`ToggleGroup\`) et \`Alert\` remplacent leurs homologues Swing.
- Les événements se branchent via les raccourcis **\`setOnAction(e -> ...)\`** ou génériquement via **\`addEventHandler(EventType, handler)\`** ; la propagation suit deux phases : **Capture (\`EventFilter\`)** de la racine vers la cible, puis **Bubbling (\`EventHandler\`)** de la cible vers la racine.

## Créer un layout, des widgets et des événements en Java (CH10 slides 30–32)

\`\`\`java
// 1. Créer le container (hérite de Pane)
HBox hbox = new HBox(12); // espacement de 12 px entre les enfants

// 2. Créer et paramétrer les widgets
TextField txtLogin = new TextField();
txtLogin.setPromptText("Votre login");

Button connexionButton = new Button();
connexionButton.setText("Connexion");

// 3. Associer un EventHandler (deux syntaxes du cours)
connexionButton.setOnAction(event -> System.out.println("Connexion : " + txtLogin.getText()));
// ou forme générique :
connexionButton.addEventHandler(MouseEvent.MOUSE_CLICKED, e -> System.out.println("Clic souris"));

// 4. Ajouter au container du Scene Graph
hbox.getChildren().addAll(txtLogin, connexionButton);
\`\`\`

## Principaux conteneurs JavaFX

| Conteneur (\`javafx.scene.layout\`) | Disposition | Équivalent Swing proche |
|---|---|---|
| **\`HBox(spacing)\`** | Aligne les enfants sur une **ligne** horizontale | \`BoxLayout(X_AXIS)\` / \`FlowLayout\` |
| **\`VBox(spacing)\`** | Empile les enfants sur une **colonne** verticale | \`BoxLayout(Y_AXIS)\` |
| **\`BorderPane\`** | 5 zones : \`top\`, \`bottom\`, \`left\`, \`right\`, \`center\` | \`BorderLayout\` |
| **\`GridPane\`** | Grille flexible (\`columnIndex\`, \`rowIndex\`, \`hgap\`, \`vgap\`) | \`GridLayout\` / \`GridBagLayout\` |
| **\`StackPane\`** | Superpose les nœuds les uns sur les autres (centrés) | \`OverlayLayout\` |

### Propagation d’un événement : Capture vs Bubbling

\`\`\`diagram
dir: LR
node stage1 "Stage" [accent]
  sub: Phase 1 : CAPTURE
  pos: 0,0
node scene1 "Scene" [accent]
  pos: 1,0
node vbox1 "VBox" [accent]
  sub: EventFilter
  pos: 2,0
node btn1 "Button" [amber]
  sub: Target
  pos: 3,0
node btn2 "Button" [green]
  sub: EventHandler
  pos: 3,1
node vbox2 "VBox" [green]
  sub: EventHandler
  pos: 2,1
node scene2 "Scene" [green]
  pos: 1,1
node stage2 "Stage" [green]
  sub: Phase 2 : BUBBLING
  pos: 0,1

stage1 -> scene1
scene1 -> vbox1
vbox1 -> btn1
btn1 -> btn2 : dispatch
btn2 -> vbox2
vbox2 -> scene2
scene2 -> stage2
\`\`\`

Appeler \`event.consume()\` à n’importe quelle étape **stoppe** immédiatement la propagation restante.

:::exam À retenir
- \`ButtonGroup\` (Swing) devient **\`ToggleGroup\`** (JavaFX) pour les \`RadioButton\`.
- \`JOptionPane\` (Swing) devient **\`Alert\`** (\`Alert.AlertType.CONFIRMATION\`, \`INFORMATION\`, \`ERROR\`) en JavaFX.
- \`setOnAction\` n’enregistre qu’un seul gestionnaire de convenance, alors que \`addEventHandler\` permet d’en cumuler plusieurs sur le même nœud.
:::`,
      examples: [
        {
          id: 'ch10-propagation-event',
          title: 'Simulation Capture (EventFilter), Target, Bubbling (EventHandler) et consume()',
          code: `import java.util.*;
import java.util.function.Consumer;

public class Main {
    static class FxEvent {
        final String type, target;
        private boolean consumed = false;
        FxEvent(String type, String target) { this.type = type; this.target = target; }
        void consume() { this.consumed = true; }
        boolean isConsumed() { return consumed; }
    }

    static class FxNode {
        final String nom;
        FxNode parent;
        final List<Consumer<FxEvent>> filters = new ArrayList<>();
        final List<Consumer<FxEvent>> handlers = new ArrayList<>();

        FxNode(String nom) { this.nom = nom; }
        FxNode addChild(FxNode c) { c.parent = this; return this; }
        void addEventFilter(Consumer<FxEvent> f) { filters.add(f); }
        void addEventHandler(Consumer<FxEvent> h) { handlers.add(h); }

        void fireEvent(FxEvent ev) {
            List<FxNode> chemin = new ArrayList<>();
            for (FxNode cur = this; cur != null; cur = cur.parent) chemin.add(0, cur);

            // Phase 1 : Capture (racine -> cible)
            for (FxNode n : chemin) {
                for (var f : n.filters) { f.accept(ev); if (ev.isConsumed()) return; }
            }
            // Phase 2 : Bubbling (cible -> racine)
            for (int i = chemin.size() - 1; i >= 0; i--) {
                for (var h : chemin.get(i).handlers) { h.accept(ev); if (ev.isConsumed()) return; }
            }
        }
    }

    public static void main(String[] args) {
        FxNode root = new FxNode("BorderPane");
        FxNode hbox = new FxNode("HBox");
        FxNode btnOk = new FxNode("Button(Connexion)");
        root.addChild(hbox.addChild(btnOk));

        root.addEventFilter(e -> System.out.println("  [Capture ] BorderPane filtre " + e.type));
        hbox.addEventFilter(e -> System.out.println("  [Capture ] HBox filtre " + e.type));
        btnOk.addEventHandler(e -> System.out.println("  [Target  ] Button traite " + e.type));
        hbox.addEventHandler(e -> System.out.println("  [Bubbling] HBox reçoit " + e.type));
        root.addEventHandler(e -> System.out.println("  [Bubbling] BorderPane reçoit " + e.type));

        System.out.println("=== Scénario 1 : propagation complète ===");
        btnOk.fireEvent(new FxEvent("ACTION", "Button(Connexion)"));

        System.out.println("=== Scénario 2 : consume() sur le bouton stoppe le Bubbling ===");
        btnOk.handlers.clear();
        btnOk.addEventHandler(e -> { System.out.println("  [Target  ] Button traite + consume()"); e.consume(); });
        btnOk.fireEvent(new FxEvent("ACTION", "Button(Connexion)"));
    }
}
`,
          expected: `=== Scénario 1 : propagation complète ===
  [Capture ] BorderPane filtre ACTION
  [Capture ] HBox filtre ACTION
  [Target  ] Button traite ACTION
  [Bubbling] HBox reçoit ACTION
  [Bubbling] BorderPane reçoit ACTION
=== Scénario 2 : consume() sur le bouton stoppe le Bubbling ===
  [Capture ] BorderPane filtre ACTION
  [Capture ] HBox filtre ACTION
  [Target  ] Button traite + consume()
`,
          note: 'Montre exactement la différence entre `EventFilter` (descendant en phase Capture) et `EventHandler` (remontant en phase Bubbling) et l’effet immédiat de `event.consume()`.'
        }
      ]
    },
    {
      id: 'ch10-fxml-scenebuilder-css',
      title: 'FXML, Scene Builder, injection @FXML et feuilles de style CSS',
      content: `## L'essentiel

- **XML** (*Extensible Markup Language*) est un langage de balises arborescent servant à structurer des données (ce n’est pas un langage de programmation).
- **FXML** applique XML à JavaFX pour **décrire l’arborescence du Scene Graph** séparément du code Java ; l’outil visuel **Scene Builder** permet de générer ces fichiers \`.fxml\` en mode **Drag & Drop**.
- Trois attributs clés relient le fichier \`.fxml\` à son contrôleur Java :
  - \`fx:controller="package.MonController"\` sur la balise racine,
  - \`fx:id="txtLogin"\` relié à \`@FXML private TextField txtLogin;\`,
  - \`onAction="#connecter"\` relié à \`@FXML private void connecter()\`.
- La méthode **\`@FXML public void initialize()\`** est appelée automatiquement par \`FXMLLoader\` juste après l’injection des champs \`@FXML\`.
- JavaFX se style en **CSS** avec le préfixe **\`-fx-\`** (ex. \`-fx-background-color\`, \`-fx-font-size\`, \`-fx-text-fill\`).

:::analogie En mots simples : exactement comme le Web (HTML + CSS + JS)
- Le fichier **\`.fxml\`** joue le rôle du **HTML** (la structure des champs et boutons, dessinable à la souris dans *Scene Builder*).
- Le fichier **\`.css\`** joue le rôle du **CSS** (couleurs, marges, polices avec le préfixe \`-fx-\`).
- Le **\`Controller.java\`** joue le rôle de la logique (répond aux clics \`onAction="#..."\` et lit les champs \`@FXML\`).
:::

\`\`\`diagram
dir: LR
node sb "Scene Builder" [muted]
  sub: Drag & Drop visuel
node fxml "login.fxml + app.css" [accent]
  sub: fx:controller · fx:id · onAction
node ldr "FXMLLoader.load()" [amber]
  sub: Instancie + injecte @FXML
node ctrl "LoginController.java" [green]
  sub: appelle initialize() puis handlers

sb -> fxml : génère XML
fxml -> ldr : charge vue
ldr -> ctrl : injecte & initialise
\`\`\`

## Exemple authentique : \`login.fxml\` + \`LoginController.java\` (FS Tétouan)

\`\`\`xml
<!-- src/main/resources/fxml/login.fxml -->
<BorderPane xmlns="http://javafx.com/javafx/21" xmlns:fx="http://javafx.com/fxml/1"
            fx:controller="ma.uae.gestion.controller.LoginController"
            style="-fx-background-color: white;">
    <center>
        <VBox alignment="CENTER" spacing="12">
            <GridPane hgap="12" vgap="12">
                <Label text="Login :" GridPane.rowIndex="0" GridPane.columnIndex="0"/>
                <TextField fx:id="txtLogin" promptText="Votre login" GridPane.rowIndex="0" GridPane.columnIndex="1"/>
                <Label text="Mot de passe :" GridPane.rowIndex="1" GridPane.columnIndex="0"/>
                <PasswordField fx:id="txtPassword" GridPane.rowIndex="1" GridPane.columnIndex="1"/>
                <Label text="Type :" GridPane.rowIndex="2" GridPane.columnIndex="0"/>
                <ComboBox fx:id="cmbType" GridPane.rowIndex="2" GridPane.columnIndex="1"/>
            </GridPane>
            <HBox alignment="CENTER" spacing="12">
                <Button text="Se connecter" onAction="#connecter" defaultButton="true"/>
                <Button text="Annuler" onAction="#annuler"/>
            </HBox>
            <Label fx:id="lblMessage" style="-fx-text-fill: #b00020;"/>
        </VBox>
    </center>
</BorderPane>
\`\`\`

\`\`\`java
// ma.uae.gestion.controller.LoginController
public class LoginController {
    @FXML private TextField txtLogin;
    @FXML private PasswordField txtPassword;
    @FXML private ComboBox<String> cmbType;
    @FXML private Label lblMessage;

    @FXML
    public void initialize() {
        cmbType.getItems().setAll("Etudiant", "Professeur", "Administrateur");
        cmbType.getSelectionModel().selectFirst();
    }

    @FXML
    private void connecter() { /* appelle AuthentificationService + ouvre admin/prof/etudiant.fxml */ }

    @FXML
    private void annuler() { txtLogin.clear(); txtPassword.clear(); lblMessage.setText(""); }
}
\`\`\`

:::piege NullPointerException dans le constructeur du contrôleur !
Au moment où le **constructeur** de \`LoginController\` s’exécute, les champs \`@FXML\` (\`txtLogin\`, \`cmbType\`) sont encore **\`null\`** ! Tout code qui initialise les listes déroulantes ou les écouteurs doit impérativement être placé dans **\`initialize()\`**, jamais dans le constructeur.
:::

:::astuce Styles CSS externes
Au lieu de répéter \`style="..."\` dans le FXML, créez une feuille \`application.css\` dans \`src/main/resources/css/\` et attachez-la à la scène : \`scene.getStylesheets().add(getClass().getResource("/css/application.css").toExternalForm());\`.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 10, *FXML, Scene Builder & CSS*, projet \`GestionUniversitaire_JavaFX\`.
- [OpenJFX : Introduction to FXML](https://openjfx.io/javadoc/21/javafx.fxml/javafx/fxml/doc-files/introduction_to_fxml.html)
- [OpenJFX : JavaFX CSS Reference Guide](https://openjfx.io/javadoc/21/javafx.graphics/javafx/scene/doc-files/cssref.html)
:::`,
      examples: [
        {
          id: 'ch10-fxml-loader-sim',
          title: 'Mini-FXMLLoader : liaison fx:controller, injection @FXML, initialize() et onAction',
          code: `import java.util.*;

public class Main {
    static class SimControl {
        final String fxId; String value = "";
        SimControl(String fxId) { this.fxId = fxId; }
    }

    static class LoginControllerSim {
        SimControl txtLogin;
        SimControl cmbType;
        SimControl lblMessage;

        LoginControllerSim() {
            System.out.println("1. Constructeur : txtLogin == null ? " + (txtLogin == null));
        }
        void initialize() {
            cmbType.value = "Etudiant";
            System.out.println("3. initialize() : champs @FXML injectés, cmbType par défaut = " + cmbType.value);
        }
        void connecter() {
            if (txtLogin.value.isBlank()) {
                lblMessage.value = "Saisir le login et le mot de passe.";
            } else {
                lblMessage.value = "Bienvenue " + txtLogin.value + " -> ouverture espace " + cmbType.value;
            }
            System.out.println("4. @FXML connecter() -> lblMessage = \\"" + lblMessage.value + "\\"");
        }
    }

    public static void main(String[] args) {
        // Simulation des étapes internes d'un FXMLLoader.load("/fxml/login.fxml")
        LoginControllerSim ctrl = new LoginControllerSim();

        // Étape 2 : injection des champs correspondant aux fx:id du fichier FXML
        Map<String, SimControl> fxmlIds = Map.of(
            "txtLogin", new SimControl("txtLogin"),
            "cmbType", new SimControl("cmbType"),
            "lblMessage", new SimControl("lblMessage")
        );
        ctrl.txtLogin = fxmlIds.get("txtLogin");
        ctrl.cmbType = fxmlIds.get("cmbType");
        ctrl.lblMessage = fxmlIds.get("lblMessage");
        System.out.println("2. FXMLLoader   : injection de " + fxmlIds.size() + " champs @FXML effectuée");

        // Étape 3 : appel automatique à initialize()
        ctrl.initialize();

        // Étape 4 : interactions utilisateur -> onAction="#connecter"
        ctrl.connecter();
        ctrl.txtLogin.value = "o.abdoun";
        ctrl.cmbType.value = "Professeur";
        ctrl.connecter();
    }
}
`,
          expected: `1. Constructeur : txtLogin == null ? true
2. FXMLLoader   : injection de 3 champs @FXML effectuée
3. initialize() : champs @FXML injectés, cmbType par défaut = Etudiant
4. @FXML connecter() -> lblMessage = "Saisir le login et le mot de passe."
4. @FXML connecter() -> lblMessage = "Bienvenue o.abdoun -> ouverture espace Professeur"
`,
          note: 'Reproduit l’ordre exact exécuté par `FXMLLoader` (constructeur → injection des `fx:id` → `initialize()` → appels `onAction="#..."`) et explique pourquoi `txtLogin` vaut `null` dans le constructeur.'
        }
      ]
    },
    {
      id: 'ch10-properties-bindings',
      title: 'Propriétés observables (Properties) et liaisons de données (Bindings)',
      content: `## L'essentiel

- Une **Property JavaFX** (\`SimpleStringProperty\`, \`SimpleIntegerProperty\`, \`SimpleDoubleProperty\`, \`SimpleBooleanProperty\`) encapsule une valeur et **notifie automatiquement** ses observateurs à chaque modification.
- On observe un changement avec **\`addListener((obs, oldVal, newVal) -> ...)\`** (ex. sélection d’une ligne dans \`TableView\`).
- Un **Binding** synchronise automatiquement une propriété avec une autre, sans écrire de listener manuel :
  - **Unidirectionnel** (\`cible.bind(source)\`) : \`cible\` suit \`source\` en lecture seule.
  - **Bidirectionnel** (\`a.bindBidirectional(b)\`) : toute modification de \`a\` met à jour \`b\` et inversement.
  - **Calculé** (\`Bindings.createStringBinding(...)\`, \`a.multiply(b)\`, \`txt.textProperty().isEmpty()\`) : formules réactives en temps réel.

:::analogie En mots simples : comme une formule Excel
Dans un tableur, vous écrivez \`= A1 * B1\` une seule fois : dès que vous changez le prix ou la quantité, le total se recalcule instantanément tout seul. En JavaFX, une **\`Property\`** est une cellule observable et un **\`Binding\`** est la formule automatique, fini les \`ActionListener\` manuels pour tout recalculer.
:::

## Exemples JavaFX réels (Properties & Bindings)

\`\`\`java
// 1. Propriétés sur un modèle JavaFX
public class ProduitFX {
    private final StringProperty nom = new SimpleStringProperty();
    private final DoubleProperty prix = new SimpleDoubleProperty();
    private final IntegerProperty promo = new SimpleIntegerProperty();

    public StringProperty nomProperty()  { return nom; }
    public DoubleProperty prixProperty() { return prix; }
    public IntegerProperty promoProperty() { return promo; }
}

// 2. Désactiver automatiquement le bouton "Se connecter" si login ou mot de passe vide
btnConnecter.disableProperty().bind(
    txtLogin.textProperty().isEmpty().or(txtPassword.textProperty().isEmpty())
);

// 3. Binding calculé : afficher le prix net en direct quand le JSlider/Slider bouge
DoubleBinding prixNet = prixProp.multiply(
    Bindings.subtract(1.0, promoProp.divide(100.0))
);
lblPrixNet.textProperty().bind(Bindings.format("Prix net : %.2f DH", prixNet));

// 4. Binding bidirectionnel : synchroniser un Slider et un champ numérique
sliderPromo.valueProperty().bindBidirectional(promoProp);

// 5. ChangeListener sur la sélection d'une TableView (GestionProfesseurController.java)
table.getSelectionModel().selectedItemProperty().addListener((obs, oldVal, newVal) -> {
    if (newVal != null) afficherDetails(newVal);
});
\`\`\`

| Mécanisme | Sens | Modification manuelle de la cible ? | Cas d’usage typique |
|---|---|---|---|
| \`addListener\` | Réaction impérative | Libre | Charger un formulaire à la sélection d’une ligne |
| \`bind\` | Source → Cible | **Interdite** (\`RuntimeException\`) | Label calculé, bouton activé/désactivé |
| \`bindBidirectional\` | Source ↔ Cible | **Autorisée** des deux côtés | Synchroniser \`TextField\` ↔ modèle ou \`Slider\` |

:::piege Modifier une propriété liée par \`bind()\` lève une exception !
Une propriété liée de manière unidirectionnelle (\`lbl.textProperty().bind(...)\`) ne peut plus être modifiée par \`lbl.setText(...)\` : JavaFX lève \`RuntimeException: A bound value cannot be set\`. Il faut d’abord appeler \`unbind()\` ou utiliser un binding bidirectionnel.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 10, *Properties & Bindings*.
- [Oracle JavaFX Tutorial : Using JavaFX Properties and Binding](https://docs.oracle.com/javase/8/javafx/properties-binding-tutorial/binding.htm)
:::`,
      examples: [
        {
          id: 'ch10-properties-bindings-sim',
          title: 'Implémentation pure Java de Property<T>, addListener, bind et bindBidirectional',
          code: `import java.util.*;
import java.util.function.Supplier;

public class Main {
    @FunctionalInterface
    interface ChangeListener<T> { void changed(T oldVal, T newVal); }

    static class Property<T> {
        private T value;
        private boolean bound = false;
        private boolean updating = false;
        private final List<ChangeListener<T>> listeners = new ArrayList<>();

        Property(T init) { this.value = init; }
        T get() { return value; }

        void set(T newVal) {
            if (bound) throw new IllegalStateException("A bound value cannot be set");
            setInternal(newVal);
        }
        private void setInternal(T newVal) {
            if (Objects.equals(this.value, newVal)) return;
            T old = this.value;
            this.value = newVal;
            for (var l : listeners) l.changed(old, newVal);
        }
        void addListener(ChangeListener<T> l) { listeners.add(l); }

        void bind(Supplier<T> formule, Property<?>... deps) {
            this.bound = true;
            setInternal(formule.get());
            for (Property<?> d : deps) d.addListener((o, n) -> setInternal(formule.get()));
        }

        void bindBidirectional(Property<T> other) {
            other.setInternal(this.value);
            this.addListener((o, n) -> { if (!updating) { updating = true; other.setInternal(n); updating = false; } });
            other.addListener((o, n) -> { if (!updating) { updating = true; this.setInternal(n); updating = false; } });
        }
    }

    public static void main(String[] args) {
        Property<String> txtLogin = new Property<>("");
        Property<String> txtPass  = new Property<>("");
        Property<Boolean> btnDisable = new Property<>(true);

        // Binding unidirectionnel calculé
        btnDisable.bind(() -> txtLogin.get().isBlank() || txtPass.get().isBlank(), txtLogin, txtPass);
        btnDisable.addListener((o, n) -> System.out.println("[Binding] btnConnecter.disable = " + n));

        System.out.println("Initial -> btnDisable = " + btnDisable.get());
        txtLogin.set("o.abdoun");
        txtPass.set("Prof#2026");

        // Binding calculé sur un prix remisé (StoreDB)
        Property<Double> prix = new Property<>(1000.0);
        Property<Integer> promoSlider = new Property<>(0);
        Property<Integer> promoChamp  = new Property<>(0);
        promoSlider.bindBidirectional(promoChamp);

        Property<String> lblNet = new Property<>("");
        lblNet.bind(() -> String.format(Locale.US, "Prix net : %.2f DH",
            prix.get() * (1.0 - promoSlider.get() / 100.0)), prix, promoSlider);

        promoChamp.set(20); // modifie aussi promoSlider via bindBidirectional -> recalcule lblNet
        System.out.println("Après promoChamp=20 -> slider=" + promoSlider.get() + "%, " + lblNet.get());
    }
}
`,
          expected: `Initial -> btnDisable = true
[Binding] btnConnecter.disable = false
Après promoChamp=20 -> slider=20%, Prix net : 800.00 DH
`,
          note: 'Reconstitue en pur Java le moteur interne des `Property` et `Binding` de JavaFX : bouton réactif à la saisie et liaison bidirectionnelle recalculant instantanément le prix remisé.'
        }
      ]
    },
    {
      id: 'ch10-tableview-concurrence-task',
      title: 'TableView, ObservableList et tâches de fond (Task & Platform.runLater)',
      content: `## L'essentiel

- **\`TableView<T>\`** affiche une **\`ObservableList<T>\`** (\`FXCollections.observableArrayList()\`) : toute addition ou suppression dans la liste met à jour le tableau automatiquement.
- Pour filtrer/trier sans dupliquer les données, on enveloppe la liste dans **\`FilteredList<T>\`** puis **\`SortedList<T>\`** (équivalent moderne de \`TableRowSorter\`/\`RowFilter\` en Swing).
- Les colonnes (\`TableColumn<T, V>\`) extraient leurs valeurs via une lambda typée \`col.setCellValueFactory(data -> data.getValue().nomProperty())\`.
- **Concurrence JavaFX** : exécuter une requête JDBC/MySQL sur le *JavaFX Application Thread* fige l’interface. On utilise **\`javafx.concurrent.Task<V>\`** (\`call()\` sur un thread de fond) et on met à jour l’UI dans \`setOnSucceeded\` / \`setOnFailed\` ou via **\`Platform.runLater(() -> ...)\`**.

:::analogie En mots simples : le cuisinier en coulisses et le serveur en salle
Le *JavaFX Application Thread* est le seul autorisé à toucher l’écran (comme le serveur en salle). La \`Task<V>\` travaille en coulisses (requête SQL longue) et, une fois le plat prêt, elle le dépose au passe-plat (\`Platform.runLater\` / \`setOnSucceeded\`) pour que l’écran se mette à jour sans jamais se figer.
:::

\`\`\`diagram
dir: LR
node ui1 "FX Application Thread" [accent]
  sub: Clic « Charger » (UI fluide)
node bg "Worker Thread (Task.call)" [amber]
  sub: SELECT MySQL DBFSTetouan
node pass "Platform.runLater / setOnSucceeded" [green]
  sub: Retour sécurisé vers l'UI
node tv "TableView (ObservableList)" [accent]
  sub: Rafraîchissement automatique

ui1 -> bg : new Thread(task).start()
bg -> pass : List<Professeur>
pass -> tv : donnees.setAll(...)
\`\`\`

## \`TableView\` + \`FilteredList\` en JavaFX

\`\`\`java
ObservableList<Professeur> donnees = FXCollections.observableArrayList(dao.lister());
FilteredList<Professeur> filtree = new FilteredList<>(donnees, p -> true);

// Recherche dynamique en temps réel à chaque frappe dans txtRecherche
txtRecherche.textProperty().addListener((obs, oldVal, q) -> {
    String lower = (q == null ? "" : q.trim().toLowerCase());
    filtree.setPredicate(p -> lower.isEmpty()
        || p.getNom().toLowerCase().contains(lower)
        || p.getSpecialite().toLowerCase().contains(lower));
});

SortedList<Professeur> triee = new SortedList<>(filtree);
triee.comparatorProperty().bind(table.comparatorProperty());
table.setItems(triee);
\`\`\`

## Charger des données MySQL sans figer l’interface (\`Task<V>\`)

\`\`\`java
Task<List<Professeur>> tache = new Task<>() {
    @Override
    protected List<Professeur> call() throws Exception {
        updateMessage("Chargement depuis DBFSTetouan...");
        updateProgress(1, 2);
        List<Professeur> res = professeurDAO.listerTous(); // exécuté sur un thread de fond
        updateProgress(2, 2);
        return res;
    }
};

// Liaison automatique d'une ProgressBar et d'un Label de statut
progressBar.progressProperty().bind(tache.progressProperty());
lblStatut.textProperty().bind(tache.messageProperty());

// Callbacks exécutés AUTOMATIQUEMENT sur le JavaFX Application Thread
tache.setOnSucceeded(e -> donnees.setAll(tache.getValue()));
tache.setOnFailed(e -> new Alert(Alert.AlertType.ERROR, tache.getException().getMessage()).showAndWait());

Thread worker = new Thread(tache);
worker.setDaemon(true); // ne bloque pas la fermeture de la JVM
worker.start();
\`\`\`

:::piege Modifier un nœud depuis un thread de fond -> IllegalStateException !
Si un thread de fond appelle directement \`lblStatut.setText("Terminé")\`, JavaFX lève \`IllegalStateException: Not on FX application thread\`. Utilisez toujours \`Task\` (\`setOnSucceeded\`, \`updateMessage\`) ou enveloppez l’appel dans \`Platform.runLater(() -> lblStatut.setText("Terminé"))\`.
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 10, *TableView, FilteredList & Concurrence Task*, TD5 V3.
- [OpenJFX Javadoc : javafx.concurrent.Task](https://openjfx.io/javadoc/21/javafx.graphics/javafx/concurrent/Task.html)
:::`,
      examples: [
        {
          id: 'ch10-tableview-task-sim',
          title: 'Simulation ObservableList + FilteredList + Task asynchrone avec Platform.runLater',
          code: `import java.util.*;
import java.util.function.*;

public class Main {
    record Prof(int id, String nom, String specialite, String dep) {}

    static class PlatformSim {
        private static final Queue<Runnable> fxQueue = new ArrayDeque<>();
        static void runLater(Runnable r) { fxQueue.add(r); }
        static void drainFxThread() {
            while (!fxQueue.isEmpty()) fxQueue.poll().run();
        }
    }

    static class ObservableListSim<T> {
        private final List<T> items = new ArrayList<>();
        private final List<Runnable> onChange = new ArrayList<>();
        void addListener(Runnable r) { onChange.add(r); }
        void setAll(List<T> data) { items.clear(); items.addAll(data); onChange.forEach(Runnable::run); }
        List<T> filtered(Predicate<T> p) { return items.stream().filter(p).toList(); }
    }

    static abstract class TaskSim<V> {
        private Consumer<V> onSucceeded;
        void setOnSucceeded(Consumer<V> c) { this.onSucceeded = c; }
        protected void updateProgress(int workDone, int max) {
            int pct = (workDone * 100) / max;
            PlatformSim.runLater(() -> System.out.println("[FX-Thread] ProgressBar = " + pct + "%"));
        }
        protected abstract V call();
        void executer() {
            V result = call(); // exécuté sur worker
            if (onSucceeded != null) PlatformSim.runLater(() -> onSucceeded.accept(result));
        }
    }

    public static void main(String[] args) {
        ObservableListSim<Prof> tableItems = new ObservableListSim<>();
        tableItems.addListener(() -> System.out.println("[TableView] Notification : données mises à jour"));

        TaskSim<List<Prof>> loadTask = new TaskSim<>() {
            @Override protected List<Prof> call() {
                System.out.println("[Worker] SELECT * FROM professeur INNER JOIN departement...");
                updateProgress(1, 2);
                List<Prof> rows = List.of(
                    new Prof(1, "Abdoun", "Génie Logiciel", "Informatique"),
                    new Prof(2, "Tazi", "Algèbre", "Mathématiques"),
                    new Prof(3, "Alaoui", "JavaFX & BD", "Informatique")
                );
                updateProgress(2, 2);
                return rows;
            }
        };

        loadTask.setOnSucceeded(liste -> {
            tableItems.setAll(liste);
            List<Prof> filtres = tableItems.filtered(p -> p.dep().equalsIgnoreCase("Informatique"));
            System.out.println("[FilteredList] Département=Informatique (" + filtres.size() + ") :");
            for (Prof p : filtres) System.out.println("  - #" + p.id() + " " + p.nom() + " (" + p.specialite() + ")");
        });

        loadTask.executer();
        PlatformSim.drainFxThread();
    }
}
`,
          expected: `[Worker] SELECT * FROM professeur INNER JOIN departement...
[FX-Thread] ProgressBar = 50%
[FX-Thread] ProgressBar = 100%
[TableView] Notification : données mises à jour
[FilteredList] Département=Informatique (2) :
  - #1 Abdoun (Génie Logiciel)
  - #3 Alaoui (JavaFX & BD)
`,
          note: 'Reproduit le flux d’une `Task<List<Prof>>` qui charge la base hors du thread UI, pousse les mises à jour de progression sur `Platform.runLater` puis alimente `TableView` et `FilteredList`.'
        }
      ]
    },
    {
      id: 'ch10-td-examen',
      title: 'TD & Examen : GestionUniversitaire en JavaFX et équivalences Swing/JavaFX',
      content: `## L'essentiel

- Ce sujet synthétise le projet **\`GestionUniversitaire_JavaFX\`** (TD5 V3 : FS Tétouan) : authentification par profil (\`login.fxml\` → \`admin.fxml\` / \`prof.fxml\` / \`etudiant.fxml\`) et écran CRUD Professeurs (\`gestion-professeur.fxml\` + \`GestionProfesseurController\`).
- Savoir **traduire mentalement** n’importe quel écran Swing en JavaFX grâce au tableau d’équivalences ci-dessous.
- L’exemple exécutable simule de bout en bout le routage par profil et le contrôleur CRUD JavaFX de \`GestionUniversitaire\`.

## Exercice 1 : Équivalences Swing ↔ JavaFX (à maîtriser pour l’examen)

| Concept / Besoin | Swing (\`javax.swing\`) | JavaFX (\`javafx.*\`) |
|---|---|---|
| Fenêtre principale | \`JFrame\` | \`Stage\` + \`Scene\` |
| Conteneur / Mise en page | \`JPanel\` + \`BorderLayout\` / \`GridLayout\` | \`BorderPane\`, \`GridPane\`, \`VBox\`, \`HBox\` |
| Bouton radio exclusif | \`JRadioButton\` + \`ButtonGroup\` | \`RadioButton\` + \`ToggleGroup\` |
| Liste déroulante | \`JComboBox<T>\` | \`ComboBox<T>\` |
| Tableau et modèle | \`JTable\` + \`DefaultTableModel\` | \`TableView<T>\` + \`ObservableList<T>\` |
| Filtrage dynamique | \`TableRowSorter\` + \`RowFilter\` | \`FilteredList<T>\` + \`SortedList<T>\` |
| Boîte de dialogue / Confirmation | \`JOptionPane.showConfirmDialog\` | \`Alert(Alert.AlertType.CONFIRMATION)\` |
| Écouteur de clic | \`btn.addActionListener(e -> ...)\` | \`btn.setOnAction(e -> ...)\` ou \`onAction="#..."\` |
| Design séparé + style | Code Java + \`LookAndFeel\` | **FXML** (Scene Builder) + **CSS** (\`-fx-*\`) |
| Tâche longue en fond | \`SwingWorker\` + \`SwingUtilities.invokeLater\` | \`Task<V>\` + \`Platform.runLater\` |

## Exercice 2 : Extrait commenté de \`GestionProfesseurController.java\` (TD5 V3)

\`\`\`java
// Extrait du vrai contrôleur JavaFX du projet FS Tétouan
@FXML
private void supprimer() {
    if (id < 0) return;
    Alert confirm = new Alert(Alert.AlertType.CONFIRMATION,
            "Confirmer la suppression ?", ButtonType.YES, ButtonType.NO);
    if (confirm.showAndWait().orElse(ButtonType.NO) != ButtonType.YES) {
        return;
    }
    try {
        dao.supprimer(id);
        actualiser();
        vider();
    } catch (Exception e) {
        message.setText(e.getMessage());
    }
}
\`\`\`

### Routage par profil dans \`LoginController.java\` (TD5 V3)

\`\`\`java
String fxml = switch (compte.type()) {
    case "Administrateur" -> "admin.fxml";
    case "Professeur"     -> "prof.fxml";
    default               -> "etudiant.fxml";
};
Navigation.ouvrir(fxml, "Espace " + compte.type(), 1000, 700);
\`\`\`

:::exam Astuce finale Élément 3
En examen, les quatre chapitres forment une progression logique : **CH7** (pourquoi GUI, événementiel, MVC, comparatif AWT/Swing/JavaFX/SWT) → **CH8** (coder les composants Swing, \`JTable\`, Excel TSV) → **CH9** (structurer en MVC/DAO/Service/Transactions/Sécurité) → **CH10** (moderniser avec JavaFX, FXML, Properties/Bindings et \`Task\`).
:::`,
      examples: [
        {
          id: 'ch10-td-gestion-univ-fx',
          title: 'Simulation GestionUniversitaire JavaFX : routage LoginController + CRUD ProfesseurController',
          code: `import java.util.*;

public class Main {
    record Compte(String login, String type) {}
    record Professeur(int id, String nom, String prenom, String email, String specialite, String dep) {}

    static class NavigationSim {
        static String ouvrirPour(Compte c) {
            String fxml = switch (c.type()) {
                case "Administrateur" -> "admin.fxml";
                case "Professeur"     -> "prof.fxml";
                default               -> "etudiant.fxml";
            };
            System.out.println("[Navigation] " + c.login() + " (" + c.type() + ") -> chargement de /fxml/" + fxml);
            return fxml;
        }
    }

    static class GestionProfesseurControllerSim {
        private final List<Professeur> observableTable = new ArrayList<>();
        private int seq = 1;

        void ajouter(String nom, String prenom, String email, String spec, String dep) {
            if (nom.isBlank() || !email.contains("@") || email.contains(" ")) {
                System.out.println("[Label message] Erreur : email ou nom invalide.");
                return;
            }
            observableTable.add(new Professeur(seq++, nom, prenom, email, spec, dep));
            System.out.println("[TableView] Ajouté -> " + nom + " " + prenom + " (" + dep + ")");
        }

        void supprimer(int id, boolean confirmYes) {
            if (!confirmYes) {
                System.out.println("[Alert CONFIRMATION] Suppression #" + id + " annulée par l'utilisateur.");
                return;
            }
            boolean removed = observableTable.removeIf(p -> p.id() == id);
            System.out.println("[Alert CONFIRMATION] Suppression #" + id + " confirmée -> removed=" + removed);
        }

        void rechercher(String motCle) {
            String q = motCle.toLowerCase();
            List<Professeur> res = observableTable.stream()
                .filter(p -> p.nom().toLowerCase().contains(q)
                          || p.specialite().toLowerCase().contains(q)
                          || p.dep().toLowerCase().contains(q))
                .toList();
            System.out.println("[TableView Recherche=\\"" + motCle + "\\"] " + res.size() + " résultat(s) :");
            for (Professeur p : res) System.out.println("  #" + p.id() + " " + p.nom() + " " + p.prenom() + " | " + p.specialite());
        }
    }

    public static void main(String[] args) {
        NavigationSim.ouvrirPour(new Compte("admin", "Administrateur"));
        NavigationSim.ouvrirPour(new Compte("o.abdoun", "Professeur"));
        NavigationSim.ouvrirPour(new Compte("salma.b", "Etudiant"));

        GestionProfesseurControllerSim ctrl = new GestionProfesseurControllerSim();
        ctrl.ajouter("Abdoun", "Otman", "o.abdoun@uae.ac.ma", "Java & Génie Logiciel", "Informatique");
        ctrl.ajouter("Mansouri", "Yassine", "y.mansouri@uae.ac.ma", "Réseaux", "Informatique");
        ctrl.ajouter("Erreur", "Test", "mauvais email", "Chimie", "Chimie");
        ctrl.supprimer(2, false);
        ctrl.supprimer(2, true);
        ctrl.rechercher("java");
    }
}
`,
          expected: `[Navigation] admin (Administrateur) -> chargement de /fxml/admin.fxml
[Navigation] o.abdoun (Professeur) -> chargement de /fxml/prof.fxml
[Navigation] salma.b (Etudiant) -> chargement de /fxml/etudiant.fxml
[TableView] Ajouté -> Abdoun Otman (Informatique)
[TableView] Ajouté -> Mansouri Yassine (Informatique)
[Label message] Erreur : email ou nom invalide.
[Alert CONFIRMATION] Suppression #2 annulée par l'utilisateur.
[Alert CONFIRMATION] Suppression #2 confirmée -> removed=true
[TableView Recherche="java"] 1 résultat(s) :
  #1 Abdoun Otman | Java & Génie Logiciel
`,
          note: 'Synthétise le fonctionnement réel de `LoginController` (routage FXML selon les 3 profils) et de `GestionProfesseurController` (validation, confirmation `Alert` et recherche dans `TableView`).'
        }
      ]
    }
  ]
});
