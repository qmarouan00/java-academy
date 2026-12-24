window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch8',
  number: 8,
  title: 'Composants Swing',
  duration: '4 h 00',
  description: 'Maîtriser les composants graphiques Swing (JFrame, JPanel, JMenu, Look & Feel), les Layout Managers, la gestion des événements (ActionListener, KeyListener, MouseListener), les contrôles de saisie et de sélection, JTable avec DefaultTableModel/RowFilter, l’export/import Excel (TSV) et les sujets d’examen StoreDB et contrôle d’accès.',
  topics: [
    {
      id: 'ch8-conteneurs-jframe-jpanel',
      title: 'Conteneurs Swing : JFrame, JPanel, JMenu et Look & Feel',
      content: `## L'essentiel

- Les conteneurs *top-level* (**\`JFrame\`**, \`JDialog\`) possèdent un **\`contentPane\`** qui héberge tous les composants visibles, ainsi qu’une barre de menu optionnelle (\`setJMenuBar\`).
- Les quatre appels incontournables sur un \`JFrame\` : \`setTitle\`, \`setSize\`, \`setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE)\` (ou \`DISPOSE_ON_CLOSE\` pour une fenêtre secondaire), et \`setVisible(true)\` en dernier.
- **\`JPanel\`** est le conteneur intermédiaire servant à regrouper des composants (formulaire, barre de boutons, zone de recherche) avec des dispositions indépendantes.
- Une barre de menu combine **\`JMenuBar\` → \`JMenu\` → \`JMenuItem\`**.
- Le **\`LookAndFeel\`** (Metal par défaut, Nimbus, Motif, Windows) se configure via \`UIManager.setLookAndFeel(...)\` **avant** d’instancier le moindre composant Swing.

## Structure d’une fenêtre Swing (projet Gestion Universitaire)

\`\`\`diagram
JFrame ("GESTION UNIVERSITAIRE - FS Tétouan")
 ├── JMenuBar
 │    ├── JMenu("Fichier")  ──▶ JMenuItem("Accueil"), Separator, JMenuItem("Quitter")
 │    ├── JMenu("Gestion")  ──▶ Départements, Professeurs, Filières, Modules, Étudiants, Notes
 │    └── JMenu("Aide")     ──▶ JMenuItem("À propos de l'application")
 └── ContentPane (BorderLayout par défaut)
      └── JPanel (centre)   ──▶ JLabel("Bienvenue"), ImageIcon(logo_fst_tetouan)
\`\`\`

### Code Swing réel (inspiré de \`FenetrePrincipale.java\`)

\`\`\`java
import javax.swing.*;
import java.awt.*;

public class FenetrePrincipale extends JFrame {
    public FenetrePrincipale() {
        setTitle("GESTION UNIVERSITAIRE - FS Tétouan");
        setSize(1000, 700);
        setLocationRelativeTo(null); // centre la fenêtre à l'écran
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);

        JMenuBar barre = new JMenuBar();
        JMenu menuFichier = new JMenu("Fichier");
        JMenuItem mQuitter = new JMenuItem("Quitter");
        menuFichier.add(new JMenuItem("Accueil"));
        menuFichier.addSeparator();
        menuFichier.add(mQuitter);

        JMenu menuGestion = new JMenu("Gestion");
        menuGestion.add(new JMenuItem("Professeurs"));
        menuGestion.add(new JMenuItem("Étudiants"));

        barre.add(menuFichier);
        barre.add(menuGestion);
        setJMenuBar(barre);

        mQuitter.addActionListener(e -> System.exit(0));
    }

    public static void main(String[] args) throws Exception {
        // Toujours AVANT la création de la JFrame
        UIManager.setLookAndFeel("javax.swing.plaf.nimbus.NimbusLookAndFeel");
        SwingUtilities.invokeLater(() -> new FenetrePrincipale().setVisible(true));
    }
}
\`\`\`

## Look & Feel (*Apparence et Comportement*)

Le **Look** définit l’apparence graphique des composants ; le **Feel** définit leur comportement interactif. Chaque L&F est identifié par son nom de classe complet :

| Look & Feel | Nom de classe complet | Remarque |
|---|---|---|
| **Metal** (défaut) | \`javax.swing.plaf.metal.MetalLookAndFeel\` | Portable, chargé par défaut |
| **Nimbus** | \`javax.swing.plaf.nimbus.NimbusLookAndFeel\` | Moderne, portable (JDK 6u10+) |
| **Motif** | \`com.sun.java.swing.plaf.motif.MotifLookAndFeel\` | Style Unix classique |
| **Windows** | \`com.sun.java.swing.plaf.windows.WindowsLookAndFeel\` | Uniquement disponible sous Windows |
| **Système courant** | \`UIManager.getSystemLookAndFeelClassName()\` | S’adapte automatiquement à l’OS |

:::piege EXIT_ON_CLOSE vs DISPOSE_ON_CLOSE
Sur la **fenêtre principale** (\`FenetrePrincipale\`), on utilise \`JFrame.EXIT_ON_CLOSE\` pour arrêter la JVM à la fermeture. Sur une **fenêtre secondaire** (\`GestionProfesseur\`, \`GestionEtudiant\`), il faut utiliser **\`JFrame.DISPOSE_ON_CLOSE\`**, sinon fermer la sous-fenêtre ferme toute l’application !
:::

:::exam Règle du LookAndFeel
L’appel à \`UIManager.setLookAndFeel(...)\` doit impérativement précéder l’instanciation des classes Swing, sinon c’est le thème **Metal** par défaut qui est appliqué.
:::`,
      examples: [
        {
          id: 'ch8-hierarchie-conteneurs',
          title: 'Simulation de l’arborescence JFrame / JMenuBar / JPanel et Look & Feel',
          code: `import java.util.*;

public class Main {
    static class SimNode {
        final String type, label;
        final List<SimNode> enfants = new ArrayList<>();
        SimNode(String type, String label) { this.type = type; this.label = label; }
        SimNode add(SimNode n) { enfants.add(n); return this; }
        void afficher(String indent) {
            System.out.println(indent + type + "(\\"" + label + "\\")");
            for (SimNode e : enfants) e.afficher(indent + "  ");
        }
    }

    static class SimApp {
        private String laf = "javax.swing.plaf.metal.MetalLookAndFeel";
        private boolean frameCree = false;

        void setLookAndFeel(String classeLaf) {
            if (frameCree) {
                System.out.println("[AVERTISSEMENT] setLookAndFeel appelé trop tard : L&F reste " + laf);
                return;
            }
            this.laf = classeLaf;
            System.out.println("[UIManager] LookAndFeel configuré : " + laf);
        }

        SimNode creerFenetrePrincipale() {
            frameCree = true;
            SimNode frame = new SimNode("JFrame", "GESTION UNIVERSITAIRE - FS Tétouan [EXIT_ON_CLOSE]");
            SimNode menuBar = new SimNode("JMenuBar", "barre");
            menuBar.add(new SimNode("JMenu", "Fichier")
                .add(new SimNode("JMenuItem", "Accueil"))
                .add(new SimNode("JMenuItem", "Quitter")));
            menuBar.add(new SimNode("JMenu", "Gestion")
                .add(new SimNode("JMenuItem", "Départements"))
                .add(new SimNode("JMenuItem", "Professeurs"))
                .add(new SimNode("JMenuItem", "Étudiants")));
            SimNode contentPane = new SimNode("ContentPane", "BorderLayout");
            contentPane.add(new SimNode("JPanel", "centre [BoxLayout.Y_AXIS]")
                .add(new SimNode("JLabel", "Bienvenue")));
            return frame.add(menuBar).add(contentPane);
        }
    }

    public static void main(String[] args) {
        SimApp app = new SimApp();
        app.setLookAndFeel("javax.swing.plaf.nimbus.NimbusLookAndFeel");
        SimNode principale = app.creerFenetrePrincipale();
        app.setLookAndFeel("com.sun.java.swing.plaf.motif.MotifLookAndFeel");
        principale.afficher("");
    }
}
`,
          expected: `[UIManager] LookAndFeel configuré : javax.swing.plaf.nimbus.NimbusLookAndFeel
[AVERTISSEMENT] setLookAndFeel appelé trop tard : L&F reste javax.swing.plaf.nimbus.NimbusLookAndFeel
JFrame("GESTION UNIVERSITAIRE - FS Tétouan [EXIT_ON_CLOSE]")
  JMenuBar("barre")
    JMenu("Fichier")
      JMenuItem("Accueil")
      JMenuItem("Quitter")
    JMenu("Gestion")
      JMenuItem("Départements")
      JMenuItem("Professeurs")
      JMenuItem("Étudiants")
  ContentPane("BorderLayout")
    JPanel("centre [BoxLayout.Y_AXIS]")
      JLabel("Bienvenue")
`,
          note: 'Vérifie l’ordre d’appel de `setLookAndFeel` avant création de la `JFrame` et montre l’emboîtement exact `JFrame -> JMenuBar / ContentPane -> JPanel` de `FenetrePrincipale`.'
        }
      ]
    },
    {
      id: 'ch8-layout-managers',
      title: 'Gestionnaires de disposition (Layout Managers) et setBounds()',
      content: `## L'essentiel

- Un **Layout Manager** automatise le positionnement et le redimensionnement des composants dans un conteneur via \`setLayout(...)\`.
- Dispositions par défaut à connaître : **\`BorderLayout\`** pour un \`JFrame\` (5 zones : \`NORTH\`, \`SOUTH\`, \`EAST\`, \`WEST\`, \`CENTER\`) et **\`FlowLayout\`** pour un \`JPanel\`.
- Les 6 layouts du cours : \`FlowLayout\`, \`BorderLayout\`, \`GridLayout\`, \`BoxLayout\`, \`GridBagLayout\` et \`GroupLayout\`.
- Sans layout (\`setLayout(null)\`), on positionne manuellement chaque composant avec **\`setBounds(x, y, width, height)\`**, pratique pour un croquis rapide mais non adaptatif au redimensionnement.

## Panorama des Layout Managers Swing/AWT

| Layout Manager | Comportement | Exemple d’usage dans *Gestion Universitaire* |
|---|---|---|
| **\`FlowLayout\`** | Aligne les composants ligne par ligne (flux gauche→droite). Défaut de \`JPanel\`. | Barre de boutons CRUD (\`Ajouter\`, \`Modifier\`, \`Supprimer\`, \`Vider\`), boutons radio genre |
| **\`BorderLayout\`** | Découpe en 5 régions (\`NORTH\`, \`SOUTH\`, \`EAST\`, \`WEST\`, \`CENTER\`), **1 seul composant par zone**. Défaut de \`JFrame\`. | Structure globale de \`GestionProfesseur\` (haut = formulaire, centre = \`JTable\`) |
| **\`GridLayout(r, c, h, v)\`** | Grille rectangulaire de \`r\` lignes × \`c\` colonnes, cellules de **même taille**. | Formulaire \`GridLayout(6, 2, 10, 10)\` : étiquette à gauche, champ à droite |
| **\`BoxLayout\`** | Empile verticalement (\`Y_AXIS\`) ou horizontalement (\`X_AXIS\`). | Page d’accueil centrée dans \`FenetrePrincipale\` |
| **\`GridBagLayout\`** | Grille très flexible (cellules fusionnables \`gridwidth\`, poids \`weightx/y\`). | Formulaires complexes alignés finement |
| **\`GroupLayout\`** | Regroupement hiérarchique par groupes séquentiels/parallèles. | Utilisé par les éditeurs visuels (NetBeans Matisse) |

### Combiner plusieurs Layouts grâce aux \`JPanel\`

\`\`\`java
// Organisation réelle de GestionProfesseur.java (TD5)
JPanel formulaire = new JPanel(new GridLayout(6, 2, 10, 10)); // 6 lignes, 2 colonnes
JPanel boutons    = new JPanel(new FlowLayout(FlowLayout.CENTER));
JPanel recherche  = new JPanel(new FlowLayout(FlowLayout.LEFT));

JPanel haut = new JPanel(new BorderLayout());
haut.add(formulaire, BorderLayout.CENTER);
haut.add(boutons, BorderLayout.SOUTH);

JPanel bas = new JPanel(new BorderLayout());
bas.add(recherche, BorderLayout.NORTH);
bas.add(new JScrollPane(table), BorderLayout.CENTER);

frame.setLayout(new BorderLayout());
frame.add(haut, BorderLayout.NORTH);
frame.add(bas, BorderLayout.CENTER);
\`\`\`

### Positionnement absolu avec \`setBounds()\`

\`\`\`java
frame.setLayout(null); // désactive le Layout Manager
JLabel lbl = new JLabel("Nom :");
lbl.setBounds(20, 20, 100, 25);   // x=20, y=20, largeur=100, hauteur=25
JTextField txt = new JTextField();
txt.setBounds(130, 20, 180, 25);
frame.add(lbl);
frame.add(txt);
\`\`\`

:::piege Piège classique de BorderLayout
Dans \`BorderLayout\`, ajouter deux composants dans la **même région** (ex. deux boutons dans \`BorderLayout.SOUTH\`) fait que **le second écrase le premier** ! Solution : placer les deux boutons dans un \`JPanel\` (qui utilise \`FlowLayout\`) puis ajouter ce \`JPanel\` en \`BorderLayout.SOUTH\`.
:::

:::astuce À l’examen écrit
Pour coder rapidement un formulaire propre sur copie d’examen (ex. \`StoreDB\` ou inscription \`User\`), combinez **\`BorderLayout\`** sur la fenêtre principale, **\`GridLayout(n, 2, 8, 8)\`** pour le panneau formulaire et **\`FlowLayout\`** pour le panneau des boutons.
:::`,
      examples: [
        {
          id: 'ch8-layouts-calcul',
          title: 'Calcul de géométrie (x, y, w, h) pour GridLayout, BorderLayout et setBounds',
          code: `import java.util.*;

public class Main {
    record Rect(String nom, int x, int y, int w, int h) {
        @Override public String toString() {
            return String.format("%-14s -> x=%3d, y=%3d, w=%3d, h=%3d", nom, x, y, w, h);
        }
    }

    static List<Rect> simulerGridLayout(int largeur, int hauteur, int rows, int cols, int gap, List<String> noms) {
        List<Rect> res = new ArrayList<>();
        int cellW = (largeur - (cols - 1) * gap) / cols;
        int cellH = (hauteur - (rows - 1) * gap) / rows;
        for (int i = 0; i < noms.size(); i++) {
            int r = i / cols, c = i % cols;
            res.add(new Rect(noms.get(i), c * (cellW + gap), r * (cellH + gap), cellW, cellH));
        }
        return res;
    }

    static List<Rect> simulerBorderLayout(int W, int H, int northH, int southH) {
        return List.of(
            new Rect("NORTH (form)", 0, 0, W, northH),
            new Rect("CENTER (table)", 0, northH, W, H - northH - southH),
            new Rect("SOUTH (btns)", 0, H - southH, W, southH)
        );
    }

    public static void main(String[] args) {
        System.out.println("=== GridLayout(2, 2, gap=10) dans 410x70 ===");
        List<String> champs = List.of("lblNom", "txtNom", "lblPrix", "spPrix");
        for (Rect r : simulerGridLayout(410, 70, 2, 2, 10, champs)) System.out.println("  " + r);

        System.out.println("=== BorderLayout dans 800x600 ===");
        for (Rect r : simulerBorderLayout(800, 600, 180, 50)) System.out.println("  " + r);

        System.out.println("=== setLayout(null) + setBounds ===");
        System.out.println("  " + new Rect("btnSave", 130, 220, 120, 30));
    }
}
`,
          expected: `=== GridLayout(2, 2, gap=10) dans 410x70 ===
  lblNom         -> x=  0, y=  0, w=200, h= 30
  txtNom         -> x=210, y=  0, w=200, h= 30
  lblPrix        -> x=  0, y= 40, w=200, h= 30
  spPrix         -> x=210, y= 40, w=200, h= 30
=== BorderLayout dans 800x600 ===
  NORTH (form)   -> x=  0, y=  0, w=800, h=180
  CENTER (table) -> x=  0, y=180, w=800, h=370
  SOUTH (btns)   -> x=  0, y=550, w=800, h= 50
=== setLayout(null) + setBounds ===
  btnSave        -> x=130, y=220, w=120, h= 30
`,
          note: 'Montre comment `GridLayout` répartit uniformément les cellules en tenant compte du `gap`, comment `BorderLayout` donne l’espace restant à `CENTER`, et comment `setBounds` fixe des coordonnées absolues.'
        }
      ]
    },
    {
      id: 'ch8-composants-texte-boutons',
      title: 'Composants de texte, boutons et boîtes de dialogue (JOptionPane)',
      content: `## L'essentiel

- **\`JLabel\`** affiche un texte court, une image (\`ImageIcon\`) ou les deux ; alignement via \`JLabel.LEFT\`, \`JLabel.CENTER\`, \`JLabel.RIGHT\`.
- **\`JTextField\`** (saisie 1 ligne, \`getText()\`), **\`JPasswordField\`** (mot de passe masqué, \`new String(getPassword())\`) et **\`JTextArea\`** (zone multiligne à placer dans un \`JScrollPane\`).
- **\`JButton\`** déclenche une action au clic via un \`ActionListener\`.
- **\`JOptionPane\`** affiche des messages d’information/erreur (\`showMessageDialog\`) et des confirmations Oui/Non (\`showConfirmDialog\`) avant toute suppression.

## Les composants de saisie de l’Examen Rattrapage 2026 (Q1)

Dans l’examen de rattrapage (*Gestion des utilisateurs*), le formulaire d’inscription rassemble précisément ces composants :

\`\`\`java
// Extrait du formulaire d'inscription User (Examen Rattrapage 2026, Q1)
JTextField txtNom     = new JTextField(20);
JTextField txtLogin   = new JTextField(20);
JPasswordField txtPass = new JPasswordField(20);
JTextField txtEmail   = new JTextField(20);
JTextField txtTel     = new JTextField(20);
JTextArea txtAdresse  = new JTextArea(3, 20);
JButton btnSave       = new JButton("Enregistrer");

// Lecture sécurisée des champs
String nom     = txtNom.getText().trim();
String login   = txtLogin.getText().trim();
String passwd  = new String(txtPass.getPassword()); // préférer getPassword() à getText()
String adresse = txtAdresse.getText().trim();

btnSave.addActionListener(e -> saveuser());
\`\`\`

### Boîtes de dialogue \`JOptionPane\` (TD5 & Examens)

| Méthode | Usage typique | Exemple du cours / TD5 |
|---|---|---|
| \`JOptionPane.showMessageDialog(this, msg)\` | Confirmation ou erreur | \`"Ajouté avec succès !"\`, \`"Veuillez vérifier les informations saisies."\` |
| \`JOptionPane.showConfirmDialog(this, msg, titre, JOptionPane.YES_NO_OPTION)\` | Confirmation avant suppression | Retourne \`JOptionPane.YES_OPTION\` si l’utilisateur confirme |
| \`JOptionPane.showInputDialog(this, msg)\` | Saisie rapide dans une popup | Demander un identifiant ou un mot-clé |

\`\`\`java
// Confirmation obligatoire avant suppression (TD5 & Examen Rattrapage Q5)
int rep = JOptionPane.showConfirmDialog(
    this,
    "Confirmer la suppression de l'utilisateur #" + idUser + " ?",
    "Confirmation",
    JOptionPane.YES_NO_OPTION
);
if (rep == JOptionPane.YES_OPTION) {
    supprimerUtilisateur(idUser);
    JOptionPane.showMessageDialog(this, "Supprimé avec succès !");
}
\`\`\`

:::piege JPasswordField.getText() est déprécié !
\`JPasswordField.getPassword()\` retourne un \`char[]\` (qui peut être effacé en mémoire avec \`Arrays.fill(chars, '\\0')\` après usage), contrairement à \`String\` qui reste immuable dans le *String pool*. En examen, utilisez \`new String(txtPass.getPassword())\` pour récupérer le mot de passe proprement.
:::

:::exam Messages standard du TD5
Le TD5 insiste sur le retour utilisateur via \`JOptionPane\` : « *Ajouté avec succès !* », « *Modifié avec succès !* », « *Supprimé avec succès !* » et « *Veuillez vérifier les informations saisies.* » après validation des champs.
:::`,
      examples: [
        {
          id: 'ch8-formulaire-inscription',
          title: 'Simulation du formulaire d’inscription User et confirmation JOptionPane',
          code: `import java.util.*;

public class Main {
    static class SimTextField {
        private String text = "";
        void setText(String t) { this.text = t == null ? "" : t; }
        String getText() { return text; }
    }
    static class SimPasswordField {
        private char[] chars = new char[0];
        void setPassword(String p) { this.chars = p == null ? new char[0] : p.toCharArray(); }
        char[] getPassword() { return Arrays.copyOf(chars, chars.length); }
        void clear() { Arrays.fill(chars, '\\0'); chars = new char[0]; }
    }

    static class FormInscription {
        final SimTextField txtNom = new SimTextField();
        final SimTextField txtLogin = new SimTextField();
        final SimPasswordField txtPass = new SimPasswordField();
        final SimTextField txtEmail = new SimTextField();
        final SimTextField txtTel = new SimTextField();
        final SimTextField txtAdresse = new SimTextField();

        boolean saveuser() {
            String nom = txtNom.getText().trim();
            String login = txtLogin.getText().trim();
            char[] rawPass = txtPass.getPassword();
            String pass = new String(rawPass);
            Arrays.fill(rawPass, '\\0');
            String email = txtEmail.getText().trim();

            if (nom.isEmpty() || login.isEmpty() || pass.length() < 6 || !email.contains("@") || email.contains(" ")) {
                System.out.println("[JOptionPane.ERROR] Veuillez vérifier les informations saisies.");
                return false;
            }
            System.out.println("[DB User] INSERT (" + nom + ", " + login + ", ***, " + email
                + ", " + txtTel.getText().trim() + ", " + txtAdresse.getText().trim() + ")");
            System.out.println("[JOptionPane.INFO] Ajouté avec succès !");
            txtPass.clear();
            return true;
        }
    }

    public static void main(String[] args) {
        FormInscription form = new FormInscription();

        // Tentative 1 : mot de passe trop court et email invalide
        form.txtNom.setText("Nadia El Fassi");
        form.txtLogin.setText("nelfassi");
        form.txtPass.setPassword("123");
        form.txtEmail.setText("nadia fst.ma");
        form.saveuser();

        // Tentative 2 : données valides
        form.txtPass.setPassword("Secret2026");
        form.txtEmail.setText("nadia@uae.ac.ma");
        form.txtTel.setText("0612345678");
        form.txtAdresse.setText("Avenue Sebta, Tétouan");
        form.saveuser();
    }
}
`,
          expected: `[JOptionPane.ERROR] Veuillez vérifier les informations saisies.
[DB User] INSERT (Nadia El Fassi, nelfassi, ***, nadia@uae.ac.ma, 0612345678, Avenue Sebta, Tétouan)
[JOptionPane.INFO] Ajouté avec succès !
`,
          note: 'Simule exactement les champs de l’examen Rattrapage 2026 Q1 (`txtNom`, `txtLogin`, `txtPass`, `txtEmail`, `txtTel`, `txtAdresse`), l’usage sécurisé de `getPassword()` et la validation avant insertion.'
        }
      ]
    },
    {
      id: 'ch8-evenements-listeners',
      title: 'Gestion des événements : ActionListener, KeyListener, MouseListener',
      content: `## L'essentiel

- Un **Event** représente une modification d’état (clic bouton, touche clavier, mouvement souris) définie dans \`java.awt.event\`.
- Un **Listener** est une interface enregistrée sur un composant via \`addXxxListener(...)\` : \`ActionListener\` (1 méthode : \`actionPerformed\`), \`KeyListener\` (3 méthodes : \`keyPressed\`, \`keyReleased\`, \`keyTyped\`), \`MouseListener\` (5 méthodes).
- Les classes **Adapter** (\`KeyAdapter\`, \`MouseAdapter\`) implémentent déjà toutes les méthodes à vide pour ne redéfinir que celle dont on a besoin.
- Dans un \`KeyListener\`, appeler **\`e.consume()\`** bloque la saisie d’un caractère interdit (ex. lettres dans un champ âge ou espaces dans un email).

## Tableau des Events et Listeners (\`java.awt.event\`)

| Classe Event | Interface Listener | Méthode(s) clé(s) | Composants typiques |
|---|---|---|---|
| \`ActionEvent\` | \`ActionListener\` | \`actionPerformed(ActionEvent e)\` | \`JButton\`, \`JMenuItem\`, \`JTextField\` (Entrée), \`JComboBox\` |
| \`KeyEvent\` | \`KeyListener\` / \`KeyAdapter\` | \`keyPressed\`, \`keyReleased\`, \`keyTyped\` | \`JTextField\`, \`JTextArea\` |
| \`MouseEvent\` | \`MouseListener\` / \`MouseAdapter\` | \`mouseClicked\`, \`mouseEntered\`, \`mouseExited\`, \`mousePressed\`, \`mouseReleased\` | Tous composants (\`JTable\`, \`JPanel\`...) |
| \`ItemEvent\` | \`ItemListener\` | \`itemStateChanged(ItemEvent e)\` | \`JCheckBox\`, \`JComboBox\`, \`JRadioButton\` |
| \`ChangeEvent\` (\`javax.swing.event\`) | \`ChangeListener\` | \`stateChanged(ChangeEvent e)\` | \`JSpinner\`, \`JSlider\` |
| \`WindowEvent\` | \`WindowListener\` / \`WindowAdapter\` | \`windowClosing\`, \`windowOpened\`... | \`JFrame\`, \`JDialog\` |

## Les 3 façons d’implémenter \`ActionListener\` (CH8 slide 35)

\`\`\`java
// 1. Classe anonyme ou lambda directement dans addActionListener (recommandé en Java 8+)
btnAjouter.addActionListener(e -> ajouter());

// 2. La classe fenêtre implémente ActionListener
public class MaFenetre extends JFrame implements ActionListener {
    @Override
    public void actionPerformed(ActionEvent e) {
        if (e.getSource() == btnAjouter) ajouter();
    }
}

// 3. Classe dédiée (ex. un Contrôleur MVC)
class MonActionListener implements ActionListener {
    @Override
    public void actionPerformed(ActionEvent e) { /* traitement */ }
}
btnAjouter.addActionListener(new MonActionListener());
\`\`\`

## Filtrer la saisie clavier avec \`KeyAdapter\` et \`e.consume()\`

Exemple authentique du cours (\`SwingJTextKeyListner.java\`) et de \`GestionProfesseur.java\` :

\`\`\`java
// 1. N'accepter que des chiffres pour l'âge (TD5 SwingJTextKeyListner)
zoneAge.addKeyListener(new KeyAdapter() {
    @Override
    public void keyTyped(KeyEvent e) {
        char c = e.getKeyChar();
        if (((c < '0') || (c > '9')) && (c != KeyEvent.VK_BACK_SPACE)) {
            e.consume(); // ignore le caractère saisi
        }
    }
});

// 2. Empêcher les espaces dans l'email (GestionProfesseur.java)
txtEmail.addKeyListener(new KeyAdapter() {
    @Override
    public void keyTyped(KeyEvent e) {
        if (Character.isWhitespace(e.getKeyChar())) {
            e.consume();
        }
    }
});
\`\`\`

:::exam À retenir pour l’examen
- \`ActionListener\` est une **interface fonctionnelle** (une seule méthode abstraite \`actionPerformed\`) → compatible avec les expressions lambda \`e -> ...\`.
- \`MouseListener\` a **5 méthodes** ; \`KeyListener\` en a **3** → utilisez \`MouseAdapter\` / \`KeyAdapter\` pour éviter d’écrire des méthodes vides.
- \`e.consume()\` dans \`keyTyped(KeyEvent e)\` empêche le caractère d’être inséré dans le \`JTextField\`.
:::`,
      examples: [
        {
          id: 'ch8-listeners-consume',
          title: 'Simulation de KeyAdapter (e.consume()) et ActionListener sur un formulaire',
          code: `import java.util.*;

public class Main {
    static class SimKeyEvent {
        final char keyChar;
        private boolean consumed = false;
        SimKeyEvent(char c) { this.keyChar = c; }
        char getKeyChar() { return keyChar; }
        void consume() { this.consumed = true; }
        boolean isConsumed() { return consumed; }
    }

    interface KeyFilter { void keyTyped(SimKeyEvent e); }

    static class ChampFiltre {
        final String nom;
        private final StringBuilder buffer = new StringBuilder();
        private final List<KeyFilter> listeners = new ArrayList<>();

        ChampFiltre(String nom) { this.nom = nom; }
        void addKeyListener(KeyFilter f) { listeners.add(f); }

        void simulerFrappe(String saisie) {
            for (char c : saisie.toCharArray()) {
                SimKeyEvent ev = new SimKeyEvent(c);
                for (KeyFilter f : listeners) f.keyTyped(ev);
                if (!ev.isConsumed()) buffer.append(c);
            }
        }
        String getText() { return buffer.toString(); }
    }

    public static void main(String[] args) {
        // Cas 1 : champ âge (uniquement chiffres, cf. SwingJTextKeyListner.java)
        ChampFiltre zoneAge = new ChampFiltre("zoneAge");
        zoneAge.addKeyListener(e -> {
            char c = e.getKeyChar();
            if (c < '0' || c > '9') e.consume();
        });
        zoneAge.simulerFrappe("2a1b ans");
        System.out.println("zoneAge après filtrage   : \\"" + zoneAge.getText() + "\\"");

        // Cas 2 : champ email (sans espaces, cf. GestionProfesseur.java)
        ChampFiltre txtEmail = new ChampFiltre("txtEmail");
        txtEmail.addKeyListener(e -> {
            if (Character.isWhitespace(e.getKeyChar())) e.consume();
        });
        txtEmail.simulerFrappe(" o.abdoun @uae.ac.ma ");
        System.out.println("txtEmail après filtrage  : \\"" + txtEmail.getText() + "\\"");

        // Cas 3 : ActionListener en lambda
        Runnable btnValider = () -> System.out.println("[ActionListener] Validation -> âge="
            + zoneAge.getText() + ", email=" + txtEmail.getText());
        btnValider.run();
    }
}
`,
          expected: `zoneAge après filtrage   : "21"
txtEmail après filtrage  : "o.abdoun@uae.ac.ma"
[ActionListener] Validation -> âge=21, email=o.abdoun@uae.ac.ma
`,
          note: 'Reproduit fidèlement le mécanisme `e.consume()` des deux exemples du cours (`SwingJTextKeyListner.java` pour l’âge numérique et `GestionProfesseur.java` pour l’email sans espaces).'
        }
      ]
    },
    {
      id: 'ch8-composants-selection',
      title: 'Composants de sélection : JSpinner, JSlider, JRadioButton, JComboBox, JCheckBox',
      content: `## L'essentiel

- **\`JSpinner\`** + \`SpinnerNumberModel(init, min, max, pas)\` : saisie numérique incrémentale (ex. \`spPrix\` dans *StoreDB*), écoutée par \`ChangeListener\`.
- **\`JSlider(min, max, init)\`** : curseur borné avec graduations (\`setMajorTickSpacing\`, \`setPaintTicks(true)\`, \`setPaintLabels(true)\`), ex. \`slPromo\` de 0 % à 50 % par pas de 10 % dans *StoreDB*.
- **\`JRadioButton\`** : choix **exclusif** obligatoire avec **\`ButtonGroup\`** ; récupération via \`isSelected()\` ou \`group.getSelection().getActionCommand()\`.
- **\`JComboBox<T>\`** : liste déroulante à **sélection unique** (\`getSelectedItem()\`), idéale pour les **clés étrangères** (\`Departement\`, \`Categorie\`).
- **\`JCheckBox\`** : cases à cocher à **sélection multiple** (\`isSelected()\`, \`setSelected(boolean)\`).

## Code Swing réel de chaque composant (TD5 & Examen Normale 2026)

\`\`\`java
// 1. JSpinner : prix initial 100.0, min 0.0, max 100000.0, pas 10.0 (StoreDB Q2)
SpinnerModel modelPrix = new SpinnerNumberModel(100.0, 0.0, 100000.0, 10.0);
JSpinner spPrix = new JSpinner(modelPrix);
spPrix.addChangeListener(e -> System.out.println("Prix : " + spPrix.getValue()));

// 2. JSlider : promotion de 0% à 50% avec un pas de 10% (StoreDB Q2)
JSlider slPromo = new JSlider(0, 50, 0);
slPromo.setMajorTickSpacing(10);
slPromo.setSnapToTicks(true);
slPromo.setPaintTicks(true);
slPromo.setPaintLabels(true);
slPromo.addChangeListener(e -> System.out.println("Promo : " + slPromo.getValue() + "%"));

// 3. JRadioButton + ButtonGroup : choix exclusif du genre (GestionProfesseur.java)
JRadioButton rbMasculin = new JRadioButton("Masculin", true);
JRadioButton rbFeminin  = new JRadioButton("Féminin", false);
rbMasculin.setActionCommand("Masculin");
rbFeminin.setActionCommand("Féminin");
ButtonGroup groupeGenre = new ButtonGroup();
groupeGenre.add(rbMasculin);
groupeGenre.add(rbFeminin);
String genre = groupeGenre.getSelection().getActionCommand();

// 4. JComboBox typée pour clé étrangère (Departement / Categorie)
JComboBox<Departement> cbDep = new JComboBox<>();
cbDep.addItem(new Departement(1, "Informatique")); // affiche Departement.toString()
Departement choisi = (Departement) cbDep.getSelectedItem();

// 5. JCheckBox : choix multiples indépendants
JCheckBox chkFacture = new JCheckBox("Facture PDF", true);
JCheckBox chkGarantie = new JCheckBox("Extension garantie", false);
boolean avecFacture = chkFacture.isSelected();
\`\`\`

## Quand choisir quel composant ?

| Besoin utilisateur | Composant Swing | Cardinalité | Écouteur principal |
|---|---|---|---|
| Nombre précis avec +/- | \`JSpinner\` | 1 valeur | \`ChangeListener\` |
| Valeur dans un intervalle visuel | \`JSlider\` | 1 valeur | \`ChangeListener\` |
| Choix exclusif (2–4 options visibles) | \`JRadioButton\` + \`ButtonGroup\` | 1 seul choix | \`ActionListener\` / \`ItemListener\` |
| Choix unique dans une liste (ex. BD) | \`JComboBox<T>\` | 1 seul choix | \`ActionListener\` / \`ItemListener\` |
| Options indépendantes activables | \`JCheckBox\` | 0, 1 ou plusieurs | \`ItemListener\` |

:::piege Ne pas oublier ButtonGroup !
Ajouter des \`JRadioButton\` dans un même \`JPanel\` ne les rend **pas** mutuellement exclusifs ! Il faut impérativement les ajouter à un même **\`ButtonGroup\`** (qui est un objet logique, **pas** un composant graphique : on ne l’ajoute jamais au \`JPanel\`).
:::

:::astuce JComboBox et objets métier
Pour afficher « Informatique » dans un \`JComboBox<Departement>\` tout en conservant son \`idDepartement\` pour l’\`INSERT\` SQL, redéfinissez **\`toString()\`** dans la classe \`Departement\` pour qu’elle retourne \`nomdep\` !
:::`,
      examples: [
        {
          id: 'ch8-composants-selection-sim',
          title: 'Simulation des 5 contrôles de sélection sur un formulaire StoreDB',
          code: `import java.util.*;
import java.util.function.Consumer;

public class Main {
    record Categorie(int idCat, String nomCat) {
        @Override public String toString() { return nomCat; }
    }

    static class SimSpinner {
        private double value;
        private final double min, max, step;
        private final List<Consumer<Double>> listeners = new ArrayList<>();
        SimSpinner(double init, double min, double max, double step) {
            this.value = init; this.min = min; this.max = max; this.step = step;
        }
        void addChangeListener(Consumer<Double> l) { listeners.add(l); }
        void nextValue() { setValue(Math.min(max, value + step)); }
        void setValue(double v) {
            if (v < min || v > max) throw new IllegalArgumentException("Hors bornes");
            this.value = v;
            for (var l : listeners) l.accept(value);
        }
        double getValue() { return value; }
    }

    static class SimSlider {
        private int value;
        private final int min, max, majorTick;
        SimSlider(int min, int max, int init, int majorTick) {
            this.min = min; this.max = max; this.value = init; this.majorTick = majorTick;
        }
        void setValue(int v) {
            int clamped = Math.max(min, Math.min(max, v));
            this.value = Math.round((float) clamped / majorTick) * majorTick; // snapToTicks
        }
        int getValue() { return value; }
    }

    static class SimButtonGroup {
        private final Map<String, Boolean> boutons = new LinkedHashMap<>();
        void add(String cmd, boolean selected) {
            if (selected) boutons.replaceAll((k, v) -> false);
            boutons.put(cmd, selected);
        }
        void select(String cmd) {
            if (!boutons.containsKey(cmd)) throw new IllegalArgumentException("Inconnu: " + cmd);
            boutons.replaceAll((k, v) -> k.equals(cmd));
        }
        String getSelectedCommand() {
            return boutons.entrySet().stream().filter(Map.Entry::getValue).map(Map.Entry::getKey).findFirst().orElse("");
        }
    }

    public static void main(String[] args) {
        SimSpinner spPrix = new SimSpinner(500.0, 0.0, 50000.0, 50.0);
        spPrix.addChangeListener(v -> System.out.printf("[ChangeListener] spPrix = %.2f DH%n", v));
        spPrix.nextValue(); // 550.0

        SimSlider slPromo = new SimSlider(0, 50, 0, 10);
        slPromo.setValue(23); // arrondi au cran 20% (pas de 10%)

        List<Categorie> cbCat = List.of(new Categorie(1, "Informatique"), new Categorie(2, "Périphériques"));
        Categorie selectedCat = cbCat.get(0);

        SimButtonGroup groupePaiement = new SimButtonGroup();
        groupePaiement.add("Espèces", true);
        groupePaiement.add("Carte", false);
        groupePaiement.select("Carte");

        Map<String, Boolean> checkBoxes = new LinkedHashMap<>();
        checkBoxes.put("Livraison", true);
        checkBoxes.put("Garantie 2 ans", true);

        double net = spPrix.getValue() * (1.0 - slPromo.getValue() / 100.0);
        System.out.println("Catégorie (JComboBox)   : " + selectedCat + " (idCat=" + selectedCat.idCat() + ")");
        System.out.println("Promo (JSlider)         : " + slPromo.getValue() + "%");
        System.out.printf("Prix net                : %.2f DH%n", net);
        System.out.println("Paiement (ButtonGroup)  : " + groupePaiement.getSelectedCommand());
        System.out.println("Options (JCheckBox)     : " + checkBoxes);
    }
}
`,
          expected: `[ChangeListener] spPrix = 550.00 DH
Catégorie (JComboBox)   : Informatique (idCat=1)
Promo (JSlider)         : 20%
Prix net                : 440.00 DH
Paiement (ButtonGroup)  : Carte
Options (JCheckBox)     : {Livraison=true, Garantie 2 ans=true}
`,
          note: 'Illustre l’interaction des 5 composants de sélection (JSpinner, JSlider à pas de 10 %, JComboBox typée, ButtonGroup exclusif et JCheckBox multiples) tels que demandés dans StoreDB et TD5.'
        }
      ]
    },
    {
      id: 'ch8-jtable-crud',
      title: 'JTable, DefaultTableModel, filtrage RowFilter et opérations CRUD',
      content: `## L'essentiel

- **\`JTable\`** est la **vue** d’un tableau 2D ; les données sont stockées dans son modèle **\`DefaultTableModel\`** (architecture MVC interne à Swing).
- Placez **toujours** la \`JTable\` dans un **\`JScrollPane\`**, sinon les en-têtes de colonnes n’apparaissent pas et le défilement est impossible.
- Opérations clés du \`DefaultTableModel\` : \`addRow(Object[])\`, \`setValueAt(val, row, col)\`, \`removeRow(row)\`, \`setRowCount(0)\` (pour vider avant rechargement).
- Recherche dynamique : attacher un **\`TableRowSorter<DefaultTableModel>\`** et filtrer avec **\`sorter.setRowFilter(RowFilter.regexFilter("(?i)" + mot))\`**.
- Pour afficher des clés étrangères (TD5 & StoreDB Q4), utilisez un **\`INNER JOIN\`** en SQL afin d’afficher le nom du département/catégorie au lieu de l’ID technique.

## Configuration complète d’une \`JTable\` (modèle \`GestionProfesseur.java\`)

\`\`\`java
String[] colonnes = { "ID", "Nom", "Prénom", "Email", "Spécialité", "Genre", "Département" };

DefaultTableModel modele = new DefaultTableModel(colonnes, 0) {
    @Override
    public boolean isCellEditable(int row, int column) {
        return false; // empêche la modification directe dans les cellules
    }
};

JTable table = new JTable(modele);
table.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);

// 1. Filtrage dynamique avec TableRowSorter + RowFilter
TableRowSorter<DefaultTableModel> sorter = new TableRowSorter<>(modele);
table.setRowSorter(sorter);
// Lors d'une recherche :
sorter.setRowFilter(RowFilter.regexFilter("(?i)" + Pattern.quote(txtRecherche.getText())));

// 2. Sélection d'une ligne -> remplir le formulaire
table.getSelectionModel().addListSelectionListener(e -> {
    if (!e.getValueIsAdjusting() && table.getSelectedRow() != -1) {
        int vueRow = table.getSelectedRow();
        int modelRow = table.convertRowIndexToModel(vueRow); // crucial si tri/filtre actif !
        int id = Integer.parseInt(modele.getValueAt(modelRow, 0).toString());
        txtNom.setText(modele.getValueAt(modelRow, 1).toString());
    }
});

// 3. Toujours dans un JScrollPane
add(new JScrollPane(table), BorderLayout.CENTER);
\`\`\`

## Remplir un \`JTable\` depuis MySQL (\`loadproduct()\` : Examen Normale Q4)

\`\`\`java
public void loadproduct() {
    modele.setRowCount(0); // vider les anciennes lignes avant rechargement
    String sql = "SELECT p.IdPrd, p.NomPrd, p.Prix, c.NomCat " +
                 "FROM Produit p INNER JOIN Categorie c ON p.RefCategorie = c.IdCat";
    try (Connection cn = ConnexionBD.getConnection();
         PreparedStatement ps = cn.prepareStatement(sql);
         ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
            modele.addRow(new Object[]{
                rs.getInt("IdPrd"),
                rs.getString("NomPrd"),
                rs.getDouble("Prix"),
                rs.getString("NomCat") // nom de la catégorie au lieu de RefCategorie
            });
        }
    } catch (SQLException ex) {
        JOptionPane.showMessageDialog(this, "Erreur chargement : " + ex.getMessage());
    }
}
\`\`\`

:::piege Deux pièges classiques sur JTable
1. **Oublier \`convertRowIndexToModel\`** quand un \`TableRowSorter\` filtre ou trie la table : \`table.getSelectedRow()\` renvoie l’indice **affiché**, qui peut différer de l’indice dans \`DefaultTableModel\`.
2. **Oublier \`!e.getValueIsAdjusting()\`** dans \`ListSelectionListener\` : sans ce test, un clic souris déclenche l’écouteur **deux fois** (appui puis relâchement).
:::

:::exam Méthodes du DefaultTableModel à mémoriser
\`addRow(Object[])\`, \`removeRow(int row)\`, \`setValueAt(Object val, int row, int col)\`, \`getValueAt(int row, int col)\`, \`setRowCount(0)\`, \`getRowCount()\`.
:::`,
      examples: [
        {
          id: 'ch8-jtable-crud-sim',
          title: 'Simulation de DefaultTableModel + RowFilter avec opérations CRUD complètes',
          code: `import java.util.*;

public class Main {
    static class SimTableModel {
        final String[] columns;
        final List<Object[]> rows = new ArrayList<>();

        SimTableModel(String... columns) { this.columns = columns; }
        void addRow(Object[] row) { rows.add(Arrays.copyOf(row, columns.length)); }
        void setValueAt(Object val, int r, int c) { rows.get(r)[c] = val; }
        void removeRow(int r) { rows.remove(r); }
        void setRowCount(int n) { while (rows.size() > n) rows.remove(rows.size() - 1); }

        void afficher(String filtreRegexInsensible) {
            System.out.println(String.join(" | ", columns));
            String q = filtreRegexInsensible == null ? "" : filtreRegexInsensible.toLowerCase();
            int affiches = 0;
            for (Object[] row : rows) {
                boolean match = q.isEmpty();
                if (!match) {
                    for (Object cell : row) {
                        if (String.valueOf(cell).toLowerCase().contains(q)) { match = true; break; }
                    }
                }
                if (match) {
                    System.out.println(String.join(" | ", Arrays.stream(row).map(String::valueOf).toList()));
                    affiches++;
                }
            }
            System.out.println("-> " + affiches + " ligne(s) affichée(s)");
        }
    }

    public static void main(String[] args) {
        SimTableModel modele = new SimTableModel("ID", "Nom", "Spécialité", "Département");

        // CREATE (addRow)
        modele.addRow(new Object[]{1, "Abdoun", "Génie Logiciel", "Informatique"});
        modele.addRow(new Object[]{2, "El Amrani", "Analyse", "Mathématiques"});
        modele.addRow(new Object[]{3, "Bennani", "IA & Java", "Informatique"});

        // UPDATE (setValueAt)
        modele.setValueAt("Java & IA", 2, 2);

        System.out.println("=== Tableau complet après ajout + modification ===");
        modele.afficher("");

        System.out.println("=== RowFilter(\\"info\\") ===");
        modele.afficher("info");

        // DELETE (removeRow)
        modele.removeRow(1);
        System.out.println("=== Après removeRow(1) ===");
        modele.afficher("");
    }
}
`,
          expected: `=== Tableau complet après ajout + modification ===
ID | Nom | Spécialité | Département
1 | Abdoun | Génie Logiciel | Informatique
2 | El Amrani | Analyse | Mathématiques
3 | Bennani | Java & IA | Informatique
-> 3 ligne(s) affichée(s)
=== RowFilter("info") ===
ID | Nom | Spécialité | Département
1 | Abdoun | Génie Logiciel | Informatique
3 | Bennani | Java & IA | Informatique
-> 2 ligne(s) affichée(s)
=== Après removeRow(1) ===
ID | Nom | Spécialité | Département
1 | Abdoun | Génie Logiciel | Informatique
3 | Bennani | Java & IA | Informatique
-> 2 ligne(s) affichée(s)
`,
          note: 'Reproduit les méthodes fondamentales de `DefaultTableModel` (`addRow`, `setValueAt`, `removeRow`) et le filtrage dynamique insensible à la casse de `RowFilter`.'
        }
      ]
    },
    {
      id: 'ch8-jtable-excel-db',
      title: 'Export/Import Excel (TSV) et fenêtre d’authentification Swing',
      content: `## L'essentiel

- Pour **exporter un \`JTable\` vers Excel** (CH8 slide 48), on écrit un fichier **TSV** (*Tab-Separated Values*) : les cellules d’une ligne sont séparées par \`\\t\` et chaque ligne se termine par \`\\n\`.
- Pour **importer depuis Excel** (\`listprd.xls\`, Examen Normale Q5), on lit le fichier ligne par ligne avec \`BufferedReader\`, on découpe avec \`line.split("\\t")\` et on insère chaque ligne via \`PreparedStatement\`.
- En **authentification Swing** (TD5 Partie 2 & Rattrapage Q4), on associe \`JTextField\` (login), \`JPasswordField\` (mot de passe), éventuellement \`JComboBox\` (profil : \`Administrateur\`, \`Professeur\`, \`Étudiant\`), puis on vérifie en base via **\`PreparedStatement\`** et on journalise la connexion dans \`Connect\`.

## Exporter une \`JTable\` en Excel (TSV : CH8 slide 48)

\`\`\`java
public void exporterExcel(JTable table, File fichier) throws IOException {
    TableModel model = table.getModel();
    try (BufferedWriter bw = new BufferedWriter(new FileWriter(fichier))) {
        // 1. Ligne d'en-têtes
        for (int c = 0; c < model.getColumnCount(); c++) {
            bw.write(model.getColumnName(c) + (c < model.getColumnCount() - 1 ? "\\t" : ""));
        }
        bw.newLine();
        // 2. Lignes de données
        for (int r = 0; r < model.getRowCount(); r++) {
            for (int c = 0; c < model.getColumnCount(); c++) {
                bw.write(String.valueOf(model.getValueAt(r, c))
                        + (c < model.getColumnCount() - 1 ? "\\t" : ""));
            }
            bw.newLine();
        }
    }
}
\`\`\`

## Importer un fichier \`listprd.xls\` en base (Examen Normale Q5)

Format imposé par l’examen : \`NomPrd \\t Prix \\t RefCategorie \\n\`.

\`\`\`java
public void importproducts() {
    String sql = "INSERT INTO Produit (NomPrd, Prix, RefCategorie) VALUES (?, ?, ?)";
    try (Connection cn = ConnexionBD.getConnection();
         PreparedStatement ps = cn.prepareStatement(sql);
         BufferedReader br = new BufferedReader(new FileReader("listprd.xls"))) {
        String ligne;
        int compteur = 0;
        while ((ligne = br.readLine()) != null) {
            if (ligne.trim().isEmpty()) continue;
            String[] cols = ligne.split("\\t");
            if (cols.length < 3) continue;
            ps.setString(1, cols[0].trim());
            ps.setDouble(2, Double.parseDouble(cols[1].trim()));
            ps.setInt(3, Integer.parseInt(cols[2].trim()));
            ps.executeUpdate();
            compteur++;
        }
        loadproduct(); // recharger la JTable
        JOptionPane.showMessageDialog(this, compteur + " produit(s) importé(s) avec succès !");
    } catch (Exception ex) {
        JOptionPane.showMessageDialog(this, "Erreur import : " + ex.getMessage());
    }
}
\`\`\`

## Authentification Swing + journalisation \`Connect\` (Rattrapage Q4 & TD5)

\`\`\`java
// Vérification sécurisée par PreparedStatement (jamais de concaténation SQL !)
String sqlAuth = "SELECT IDUser FROM User WHERE Login = ? AND Passwd = ?";
String sqlLog  = "INSERT INTO Connect (IDUser, DateConnect, HeureConnect) VALUES (?, CURDATE(), CURTIME())";
\`\`\`

Dans le TD5 (Partie 2), l’écran d’authentification inclut un \`JComboBox<String>\` proposant les **trois profils** (\`Administrateur\`, \`Professeur\`, \`Étudiant\`) pour ouvrir le menu adapté au rôle de l’utilisateur connecté.

:::piege Ne jamais concaténer le login dans la requête SQL !
Écrire \`"SELECT * FROM User WHERE Login='" + login + "' AND Passwd='" + pass + "'"\` ouvre une faille critique d’**injection SQL** (ex. \`' OR '1'='1' -- \`). Utilisez **toujours** \`PreparedStatement\` et le hachage BCrypt en production (détaillé au Chapitre 9).
:::`,
      examples: [
        {
          id: 'ch8-excel-tsv-sim',
          title: 'Simulation d’export TSV depuis une JTable et d’import de listprd.xls',
          code: `import java.util.*;

public class Main {
    record Produit(int id, String nom, double prix, int refCat) {}

    public static void main(String[] args) {
        Map<Integer, String> categories = Map.of(1, "Informatique", 2, "Bureautique");
        List<Produit> base = new ArrayList<>();
        int nextId = 1;

        // Contenu simulé de listprd.xls (NomPrd \\t Prix \\t RefCategorie)
        String fichierExcelTsv =
            "Clavier Mécanique\\t450.0\\t1\\n" +
            "Ramette Papier A4\\t55.5\\t2\\n" +
            "LigneCorrompue\\tABC\\t1\\n" +
            "Écran 27 pouces\\t2300.0\\t1\\n";

        int importes = 0, ignores = 0;
        for (String ligne : fichierExcelTsv.split("\\\\n")) {
            if (ligne.isBlank()) continue;
            String[] cols = ligne.split("\\\\t");
            try {
                String nom = cols[0].trim();
                double prix = Double.parseDouble(cols[1].trim());
                int refCat = Integer.parseInt(cols[2].trim());
                if (!categories.containsKey(refCat)) throw new IllegalArgumentException("Catégorie inconnue");
                base.add(new Produit(nextId++, nom, prix, refCat));
                importes++;
            } catch (Exception e) {
                ignores++;
            }
        }
        System.out.println("[Import] " + importes + " produit(s) importé(s), " + ignores + " ligne(s) ignorée(s).");

        // Export TSV de la JTable (avec nom de catégorie)
        StringBuilder tsvOut = new StringBuilder("ID\\tNomPrd\\tPrix\\tCategorie\\n");
        for (Produit p : base) {
            tsvOut.append(p.id()).append('\\t')
                  .append(p.nom()).append('\\t')
                  .append(String.format(Locale.US, "%.2f", p.prix())).append('\\t')
                  .append(categories.get(p.refCat())).append('\\n');
        }
        System.out.println("=== Export TSV généré ===");
        System.out.print(tsvOut);
    }
}
`,
          expected: `[Import] 3 produit(s) importé(s), 1 ligne(s) ignorée(s).
=== Export TSV généré ===
ID	NomPrd	Prix	Categorie
1	Clavier Mécanique	450.00	Informatique
2	Ramette Papier A4	55.50	Bureautique
3	Écran 27 pouces	2300.00	Informatique
`,
          note: 'Simule l’importation de `listprd.xls` séparé par tabulations (avec rejet propre d’une ligne mal formée) puis l’export TSV de la `JTable` incluant le nom de la catégorie.'
        }
      ]
    },
    {
      id: 'ch8-td-examen',
      title: 'TD & Examen : StoreDB (Normale 2026) et Utilisateurs (Rattrapage 2026)',
      content: `## L'essentiel

:::enonce Série N° 5 (TD 5) — Interfaces Graphiques Swing/AWT & Profils Utilisateurs
Faire évoluer l'application *Gestion Universitaire* (Java + MySQL \`DBFSTetouan\`) avec des interfaces graphiques Swing/AWT pour gérer départements, professeurs, filières, modules et étudiants selon le profil connecté.

### Partie 1 : Interfaces graphiques de gestion (CRUD)
Chaque interface doit proposer :
1. **Ajouter** : saisir un nouvel élément et l'enregistrer en base.
2. **Modifier** : sélectionner un élément existant, charger le formulaire et sauvegarder.
3. **Supprimer** : demander une confirmation avant suppression.
4. **Afficher** : visualiser les éléments dans un tableau (\`JTable\`).
5. **Rechercher** : retrouver par identifiant ou nom.

### Contraintes de réalisation
- Utiliser JDBC et \`PreparedStatement\` sur \`DBFSTetouan\`.
- Pour les clés étrangères, afficher les noms descriptifs (département, filière, professeur) dans des listes déroulantes (\`JComboBox\`) au lieu des IDs techniques.
- Valider les saisies et afficher des boîtes de dialogue (« Ajouté avec succès ! », « Modifié avec succès ! », « Supprimé avec succès ! », « Veuillez vérifier les informations saisies. »).

### Partie 2 : Authentification et 3 profils
Créer un écran de connexion avec \`JTextField\` (Login), \`JPasswordField\` (Mot de passe), \`JComboBox\` (Type d'utilisateur), « Se connecter » et « Annuler » :
1. **Administrateur** : accès complet CRUD (départements, professeurs, filières, modules, étudiants).
2. **Professeur** : espace personnel, ses modules et étudiants associés.
3. **Étudiant** : espace personnel, sa filière, ses modules et ses notes.
:::

:::enonce Examen Normale JAVA 2026 : Sujet complet (20 pts · 01h30)
Université Abdelmalek Essaâdi · Faculté des Sciences de Tétouan · Licence IIDL S5.
Schéma : \`Categorie(IdCat, NomCat)\` et \`Produit(IdPrd, NomPrd, Prix, RefCategorie FK)\`.

### Q1 : Connexion à la base StoreDB (2 pts)
Écrire la classe \`ConnexionBD\` permettant de se connecter à la base MySQL \`StoreDB\`.

### Q2 : Interface Swing d'ajout de produit (3 pts)
Créer l'interface avec : \`txtNom\` (\`JTextField\`), \`spPrix\` (\`JSpinner\`), \`slPromo\` (\`JSlider\` 0%–50%, pas 10%), \`cbCat\` (\`JComboBox\`), \`jtProduit\` (\`JTable\`), et 3 boutons \`btnAdd\`, \`btnLoad\`, \`btnImport\`.

### Q3 : Ajout de produit — addproduct() (3 pts)
Lire et valider les champs, insérer dans \`Produit\`, mettre à jour la \`JTable\`, confirmer ou faire un \`rollback()\` en cas d'erreur.

### Q4 : Chargement des produits — loadproduct() (2 pts)
Récupérer tous les produits en affichant \`NomCat\` au lieu de \`RefCategorie\` dans un \`DefaultTableModel\`.

### Q5 : Importation Excel — importproducts() (2 pts)
Lire \`listprd.xls\` (\`NomPrd \\t Prix \\t RefCategorie\`), insérer en base, recharger la \`JTable\` et confirmer.

### Q6 : JavaFX et SWT (2 pts)
Citer les principales caractéristiques de JavaFX et SWT et comparer leurs avantages pour des interfaces modernes.

### Q7 : Collections en Java (2 pts)
Expliquer la différence entre \`List\`, \`Set\` et \`Map\`, avec une implémentation concrète et un usage typique chacun.

### Q8 : Classe abstraite vs Interface (2 pts)
Indiquer les différences avec un exemple issu de la gestion des produits dans le Store.

### Q9 : Architecture MVC (2 pts)
Décrire comment structurer l'application Desktop *Gestion de Store* selon le modèle MVC.
:::

:::enonce Examen de Rattrapage JAVA 2026 : Sujet complet (20 pts · 01h30)
Université Abdelmalek Essaâdi · Faculté des Sciences de Tétouan · Licence IIDL S5.
Schéma : \`User(IDUser, NomComplet, Login, Passwd, Email, Telephone, Adresse)\` et \`Connect(IDConnect, IDUser FK, DateConnect, HeureConnect)\`.

### Q1 : Interface d'inscription des utilisateurs (4 pts)
Swing : \`txtNom\`, \`txtLogin\`, \`txtPass\` (\`JPasswordField\`), \`txtEmail\`, \`txtTel\`, \`txtAdresse\` (\`JTextArea\`), et \`btnSave\` appelant \`saveuser()\`.

### Q2 : Enregistrement DB et fichier Excel (4 pts)
Écrire \`saveuser()\` : lire les champs, insérer dans \`User\`, ajouter dans \`User.xls\` et afficher une confirmation.

### Q3 : SQL Injection (4 pts)
Expliquer le principe, donner **3 exemples d'attaques** possibles et **3 méthodes de protection**.

### Q4 : Interface d'authentification sécurisée (4 pts)
Swing/AWT avec \`Login\`, \`Password\` et bouton \`Login\`. Après succès, enregistrer Date/Heure système dans \`Connect\`.

### Q5 : Supprimer un utilisateur (4 pts)
Saisir \`IDUser\`, bouton de suppression, demander confirmation avant d'exécuter la suppression.
:::

## Exercice 1 : Examen Normale 2026 : \`ConnexionBD\` et \`addproduct()\` transactionnel

> **Rappel du schéma** : \`Categorie(IdCat, NomCat)\` et \`Produit(IdPrd, NomPrd, Prix, RefCategorie)\`.

\`\`\`java
// Q1 : ConnexionBD (2 pts)
public class ConnexionBD {
    private static final String URL  = "jdbc:mysql://localhost:3306/StoreDB?useSSL=false";
    private static final String USER = "root";
    private static final String PASS = "";
    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(URL, USER, PASS);
    }
}

// Q3 : addproduct() avec validation + transaction + mise à jour JTable (3 pts)
public void addproduct() {
    String nom = txtNom.getText().trim();
    double prix = ((Number) spPrix.getValue()).doubleValue();
    int promo = slPromo.getValue();
    double prixFinal = prix * (1.0 - promo / 100.0);
    Categorie cat = (Categorie) cbCat.getSelectedItem();

    if (nom.isEmpty() || prix <= 0 || cat == null) {
        JOptionPane.showMessageDialog(this, "Veuillez vérifier les informations saisies.");
        return;
    }

    Connection cn = null;
    try {
        cn = ConnexionBD.getConnection();
        cn.setAutoCommit(false); // début de transaction
        String sql = "INSERT INTO Produit (NomPrd, Prix, RefCategorie) VALUES (?, ?, ?)";
        try (PreparedStatement ps = cn.prepareStatement(sql)) {
            ps.setString(1, nom);
            ps.setDouble(2, prixFinal);
            ps.setInt(3, cat.getIdCat());
            ps.executeUpdate();
        }
        cn.commit(); // validation de la transaction
        loadproduct();
        JOptionPane.showMessageDialog(this, "Produit ajouté avec succès !");
    } catch (SQLException ex) {
        if (cn != null) {
            try { cn.rollback(); } catch (SQLException ignored) {}
        }
        JOptionPane.showMessageDialog(this, "Erreur SQL (transaction annulée) : " + ex.getMessage());
    } finally {
        if (cn != null) {
            try { cn.setAutoCommit(true); cn.close(); } catch (SQLException ignored) {}
        }
    }
}
\`\`\`

## Exercice 2 : Examen Rattrapage 2026 : \`saveuser()\` (BD + \`User.xls\`) et suppression confirmée

\`\`\`java
// Q2 : Insertion dans table User + ajout dans fichier User.xls (mode append = true)
public void saveuser() {
    String nom = txtNom.getText().trim(), login = txtLogin.getText().trim();
    String pass = new String(txtPass.getPassword()), email = txtEmail.getText().trim();
    String tel = txtTel.getText().trim(), adr = txtAdresse.getText().trim();

    String sql = "INSERT INTO User (NomComplet, Login, Passwd, Email, Telephone, Adresse) VALUES (?,?,?,?,?,?)";
    try (Connection cn = ConnexionBD.getConnection();
         PreparedStatement ps = cn.prepareStatement(sql);
         BufferedWriter bw = new BufferedWriter(new FileWriter("User.xls", true))) {
        ps.setString(1, nom); ps.setString(2, login); ps.setString(3, pass);
        ps.setString(4, email); ps.setString(5, tel); ps.setString(6, adr);
        ps.executeUpdate();

        bw.write(nom + "\\t" + login + "\\t" + email + "\\t" + tel + "\\t" + adr);
        bw.newLine();
        JOptionPane.showMessageDialog(this, "Utilisateur enregistré (BD + User.xls) !");
    } catch (Exception ex) {
        JOptionPane.showMessageDialog(this, "Erreur : " + ex.getMessage());
    }
}
\`\`\`

:::exam Points qui font la différence à l’examen
1. **Mode append** \`new FileWriter("User.xls", true)\` : sans \`true\`, chaque inscription écrase le fichier précédent !
2. **Rollback explicite** dans le \`catch\` de \`addproduct()\` dès que l’énoncé mentionne « *en cas d’erreur, annule la transaction* ».
3. **Jointure SQL** dans \`loadproduct()\` pour afficher \`NomCat\` et non \`RefCategorie\`.
:::`,
      examples: [
        {
          id: 'ch8-exam-storedb-complet',
          title: 'Simulation complète StoreDB : addproduct (transaction), loadproduct, importproducts',
          code: `import java.util.*;

public class Main {
    record Categorie(int idCat, String nomCat) {}
    record Produit(int idPrd, String nomPrd, double prix, int refCat) {}

    static class StoreDBSim {
        final Map<Integer, Categorie> categories = new LinkedHashMap<>();
        final List<Produit> tableProduit = new ArrayList<>();
        private int seq = 1;

        StoreDBSim() {
            categories.put(1, new Categorie(1, "Informatique"));
            categories.put(2, new Categorie(2, "Audio"));
        }

        // Q3 : addproduct() transactionnel avec rollback simulé
        void addproduct(String nom, double prix, int promoPct, int idCat) {
            if (nom == null || nom.isBlank() || prix <= 0) {
                System.out.println("[Validation] Champs invalides, insertion annulée.");
                return;
            }
            List<Produit> snapshot = new ArrayList<>(tableProduit);
            int savedSeq = seq;
            try {
                if (!categories.containsKey(idCat)) throw new IllegalStateException("FK RefCategorie=" + idCat + " introuvable");
                double prixFinal = prix * (1.0 - promoPct / 100.0);
                tableProduit.add(new Produit(seq++, nom.trim(), prixFinal, idCat));
                System.out.println("[COMMIT] Ajouté : " + nom.trim() + " (" + String.format(Locale.US, "%.2f", prixFinal) + " DH)");
            } catch (Exception ex) {
                tableProduit.clear();
                tableProduit.addAll(snapshot);
                seq = savedSeq;
                System.out.println("[ROLLBACK] " + ex.getMessage());
            }
        }

        // Q5 : importproducts() depuis TSV
        void importproducts(String tsvContent) {
            int count = 0;
            for (String line : tsvContent.split("\\\\n")) {
                if (line.isBlank()) continue;
                String[] c = line.split("\\\\t");
                addproduct(c[0], Double.parseDouble(c[1]), 0, Integer.parseInt(c[2]));
                count++;
            }
            System.out.println("[Import] Traitement terminé (" + count + " lignes lues).");
        }

        // Q4 : loadproduct() avec jointure NomCat
        void loadproduct() {
            System.out.println("=== JTable jtProduit (INNER JOIN Categorie) ===");
            System.out.println("IdPrd | NomPrd           | Prix     | NomCat");
            for (Produit p : tableProduit) {
                System.out.printf(Locale.US, "%-5d | %-16s | %8.2f | %s%n",
                    p.idPrd(), p.nomPrd(), p.prix(), categories.get(p.refCat()).nomCat());
            }
        }
    }

    public static void main(String[] args) {
        StoreDBSim app = new StoreDBSim();
        app.addproduct("Laptop Pro", 9000.0, 10, 1);   // succès (8100.00)
        app.addproduct("Produit Err", 300.0, 0, 99);   // rollback FK
        app.importproducts("Casque BT\\t650.0\\t2\\nSSD 1To\\t890.0\\t1\\n");
        app.loadproduct();
    }
}
`,
          expected: `[COMMIT] Ajouté : Laptop Pro (8100.00 DH)
[ROLLBACK] FK RefCategorie=99 introuvable
[COMMIT] Ajouté : Casque BT (650.00 DH)
[COMMIT] Ajouté : SSD 1To (890.00 DH)
[Import] Traitement terminé (2 lignes lues).
=== JTable jtProduit (INNER JOIN Categorie) ===
IdPrd | NomPrd           | Prix     | NomCat
1     | Laptop Pro       |  8100.00 | Informatique
2     | Casque BT        |   650.00 | Audio
3     | SSD 1To          |   890.00 | Informatique
`,
          note: 'Enchaîne les 3 méthodes de l’examen Normale 2026 (`addproduct` avec rollback sur clé étrangère invalide, `importproducts` TSV et `loadproduct` affichant `NomCat`).'
        }
      ]
    }
  ]
});
