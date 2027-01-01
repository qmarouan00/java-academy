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

:::analogie En mots simples : la maison, les pièces et la décoration
- **\`JFrame\`** = la **maison entière** (les murs extérieurs et la barre de titre).
- **\`JPanel\`** = chaque **pièce** à l’intérieur (un coin formulaire, un coin boutons, un coin tableau).
- **\`Look & Feel\`** = le **style de peinture** appliqué avant de poser les meubles (c’est pourquoi \`UIManager.setLookAndFeel\` doit toujours passer avant \`new JFrame()\`).
:::

## Structure d’une fenêtre Swing (projet Gestion Universitaire)

\`\`\`diagram
type: tree
- JFrame ("GESTION UNIVERSITAIRE - FS Tétouan") [accent]
  - JMenuBar
    - JMenu("Fichier") :: JMenuItem("Accueil"), Separator, JMenuItem("Quitter")
    - JMenu("Gestion") :: Départements, Professeurs, Filières, Modules, Étudiants, Notes
    - JMenu("Aide") :: JMenuItem("À propos de l'application")
  - ContentPane (BorderLayout par défaut) [green]
    - JPanel (centre) :: JLabel("Bienvenue"), ImageIcon(logo_fst_tetouan)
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
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 8, *Conteneurs Swing & LookAndFeel*, slides 1–14 & \`FenetrePrincipale.java\` (TD5).
- [Oracle Swing Tutorial : Using Top-Level Containers (JFrame, JDialog)](https://docs.oracle.com/javase/tutorial/uiswing/components/toplevel.html)
- [Oracle Swing Tutorial : How to Set the Look and Feel](https://docs.oracle.com/javase/tutorial/uiswing/lookandfeel/plaf.html)
:::`,
      examples: [
        {
          id: 'ch8-hierarchie-conteneurs',
          title: 'Exécuter une vraie JFrame Swing (JMenuBar + Look & Feel en WebAssembly)',
          code: `import javax.swing.*;
import java.awt.*;

public class Main {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                UIManager.setLookAndFeel("javax.swing.plaf.nimbus.NimbusLookAndFeel");
                System.out.println("[UIManager] LookAndFeel Nimbus appliqué.");
            } catch (Exception ignored) {}

            JFrame frame = new JFrame("GESTION UNIVERSITAIRE - FS Tétouan");
            frame.setSize(640, 380);
            frame.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            frame.setLayout(new BorderLayout(10, 10));

            JLabel lblStatut = new JLabel("Bienvenue dans FenetrePrincipale (ContentPane)", SwingConstants.CENTER);
            lblStatut.setFont(new Font("SansSerif", Font.BOLD, 15));

            // JMenuBar -> JMenu -> JMenuItem
            JMenuBar barre = new JMenuBar();
            JMenu mFichier = new JMenu("Fichier");
            JMenuItem miAccueil = new JMenuItem("Accueil");
            JMenuItem miQuitter = new JMenuItem("Fermer la fenêtre");
            miAccueil.addActionListener(e -> {
                lblStatut.setText("Menu cliqué : Fichier > Accueil");
                System.out.println("[JMenuItem] Fichier > Accueil");
            });
            miQuitter.addActionListener(e -> frame.dispose());
            mFichier.add(miAccueil);
            mFichier.addSeparator();
            mFichier.add(miQuitter);

            JMenu mGestion = new JMenu("Gestion");
            for (String module : new String[]{"Départements", "Professeurs", "Étudiants", "Notes"}) {
                JMenuItem item = new JMenuItem(module);
                item.addActionListener(e -> {
                    lblStatut.setText("Écran ouvert : Gestion > " + module);
                    System.out.println("[JMenuItem] Gestion > " + module);
                });
                mGestion.add(item);
            }
            barre.add(mFichier);
            barre.add(mGestion);
            frame.setJMenuBar(barre);

            // Sélecteur Look & Feel en direct
            JPanel barreLaf = new JPanel(new FlowLayout(FlowLayout.CENTER, 8, 8));
            String[][] lafs = {
                {"Nimbus", "javax.swing.plaf.nimbus.NimbusLookAndFeel"},
                {"Metal", "javax.swing.plaf.metal.MetalLookAndFeel"},
                {"Motif", "com.sun.java.swing.plaf.motif.MotifLookAndFeel"}
            };
            for (String[] lf : lafs) {
                JButton b = new JButton("Look & Feel : " + lf[0]);
                b.addActionListener(e -> {
                    try {
                        UIManager.setLookAndFeel(lf[1]);
                        SwingUtilities.updateComponentTreeUI(frame);
                        lblStatut.setText("Look & Feel actif : " + lf[0]);
                        System.out.println("[LookAndFeel] Basculé vers " + lf[0]);
                    } catch (Exception ex) {
                        System.out.println("[Erreur L&F] " + ex.getMessage());
                    }
                });
                barreLaf.add(b);
            }

            frame.add(lblStatut, BorderLayout.CENTER);
            frame.add(barreLaf, BorderLayout.SOUTH);
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
            System.out.println("[JFrame] FenetrePrincipale affichée (OpenJDK 17 WebAssembly).");
        });
    }
}
`,
          expected: `[UIManager] LookAndFeel Nimbus appliqué.
[JFrame] FenetrePrincipale affichée (OpenJDK 17 WebAssembly).
`,
          note: 'Vraie fenêtre Swing compilée en Java 17 et exécutée dans votre navigateur en WebAssembly : testez les menus et changez le Look & Feel (Nimbus, Metal, Motif) en direct.'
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

:::analogie En mots simples : l’architecte automatique vs la règle en pixels
Un **Layout Manager** est un architecte qui replace automatiquement vos boutons quand l’utilisateur agrandit ou réduit la fenêtre. À l’inverse, \`setLayout(null)\` + \`setBounds(x, y, w, h)\` cloue chaque composant au sol : si la fenêtre rétrécit, vos boutons disparaissent hors cadre.
:::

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

\`\`\`diagram
type: tree
- JFrame (BorderLayout) [accent]
  - NORTH : JPanel haut (BorderLayout)
    - CENTER : JPanel formulaire (GridLayout 6×2) :: Labels + JTextField + JComboBox
    - SOUTH : JPanel boutons (FlowLayout) :: Ajouter · Modifier · Supprimer · Vider
  - CENTER : JPanel bas (BorderLayout) [green]
    - NORTH : JPanel recherche (FlowLayout) :: Champ recherche dynamique
    - CENTER : JScrollPane(JTable) :: Liste des professeurs
\`\`\`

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
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 8, *Layout Managers*, slides 15–26 & \`GestionProfesseur.java\` (TD5).
- [Oracle Swing Tutorial : A Visual Guide to Layout Managers](https://docs.oracle.com/javase/tutorial/uiswing/layout/visual.html)
:::

:::source Support officiel · CH8 Swing (Diapos 3 & 6)
- assets/java/cours/ch8-p03-composants.webp | Diapo 3 : Hiérarchie des composants d’une interface Swing
- assets/java/cours/ch8-p06-layouts.webp | Diapo 6 : Gestionnaires de disposition (Layout Managers)
:::`,
      examples: [
        {
          id: 'ch8-layouts-calcul',
          title: 'Démonstration Swing réelle : BorderLayout, GridLayout, FlowLayout, BoxLayout & setBounds',
          code: `import javax.swing.*;
import java.awt.*;

public class Main {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("Laboratoire Layout Managers (Swing réel)");
            frame.setSize(660, 400);
            frame.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            frame.setLayout(new BorderLayout(8, 8));

            JPanel zone = new JPanel();
            zone.setBorder(BorderFactory.createTitledBorder("Zone de démonstration"));
            JLabel info = new JLabel("Cliquez sur un Layout Manager ci-dessus pour réorganiser les vrais composants Swing.", SwingConstants.CENTER);

            Runnable showBorder = () -> {
                zone.removeAll();
                zone.setLayout(new BorderLayout(6, 6));
                zone.add(new JButton("NORTH (Formulaire)"), BorderLayout.NORTH);
                zone.add(new JButton("SOUTH (Barre boutons)"), BorderLayout.SOUTH);
                zone.add(new JButton("WEST"), BorderLayout.WEST);
                zone.add(new JButton("EAST"), BorderLayout.EAST);
                zone.add(new JButton("CENTER (JTable)"), BorderLayout.CENTER);
                info.setText("BorderLayout : 5 régions (NORTH, SOUTH, EAST, WEST, CENTER).");
                zone.revalidate(); zone.repaint();
                System.out.println("[Layout] BorderLayout appliqué");
            };

            Runnable showGrid = () -> {
                zone.removeAll();
                zone.setLayout(new GridLayout(3, 2, 8, 8));
                zone.add(new JLabel("Nom :")); zone.add(new JTextField("Abdoun"));
                zone.add(new JLabel("Email :")); zone.add(new JTextField("o.abdoun@uae.ac.ma"));
                zone.add(new JLabel("Département :")); zone.add(new JComboBox<>(new String[]{"Informatique", "Mathématiques"}));
                info.setText("GridLayout(3, 2, 8, 8) : toutes les cellules ont la même taille.");
                zone.revalidate(); zone.repaint();
                System.out.println("[Layout] GridLayout(3, 2) appliqué");
            };

            Runnable showFlow = () -> {
                zone.removeAll();
                zone.setLayout(new FlowLayout(FlowLayout.CENTER, 10, 10));
                for (String s : new String[]{"Ajouter", "Modifier", "Supprimer", "Vider", "Exporter Excel", "Actualiser"}) {
                    zone.add(new JButton(s));
                }
                info.setText("FlowLayout (défaut de JPanel) : aligne côte à côte puis passe à la ligne.");
                zone.revalidate(); zone.repaint();
                System.out.println("[Layout] FlowLayout appliqué");
            };

            Runnable showNull = () -> {
                zone.removeAll();
                zone.setLayout(null);
                JLabel l = new JLabel("Nom :"); l.setBounds(24, 24, 90, 26);
                JTextField t = new JTextField("Positionné par setBounds()"); t.setBounds(120, 24, 240, 26);
                JButton b = new JButton("Valider (120, 64)"); b.setBounds(120, 64, 160, 30);
                zone.add(l); zone.add(t); zone.add(b);
                info.setText("setLayout(null) + setBounds(x, y, w, h) : coordonnées fixes en pixels.");
                zone.revalidate(); zone.repaint();
                System.out.println("[Layout] setLayout(null) + setBounds appliqué");
            };

            JPanel nav = new JPanel(new FlowLayout(FlowLayout.CENTER, 6, 6));
            JButton b1 = new JButton("BorderLayout"); b1.addActionListener(e -> showBorder.run());
            JButton b2 = new JButton("GridLayout(3,2)"); b2.addActionListener(e -> showGrid.run());
            JButton b3 = new JButton("FlowLayout"); b3.addActionListener(e -> showFlow.run());
            JButton b4 = new JButton("setBounds (null)"); b4.addActionListener(e -> showNull.run());
            nav.add(b1); nav.add(b2); nav.add(b3); nav.add(b4);

            frame.add(nav, BorderLayout.NORTH);
            frame.add(zone, BorderLayout.CENTER);
            frame.add(info, BorderLayout.SOUTH);
            showBorder.run();
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
        });
    }
}
`,
          expected: `[Layout] BorderLayout appliqué
`,
          note: 'Vraie fenêtre Swing exécutée en WebAssembly : basculez entre BorderLayout, GridLayout, FlowLayout et setBounds() et redimensionnez la fenêtre pour voir le vrai comportement Swing.'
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

:::analogie En mots simples : choisir le bon champ évite la moitié des bugs
Un \`JTextField\` laisse l’utilisateur taper n’importe quoi. En choisissant \`JPasswordField\` pour un mot de passe (masqué en \`char[]\`) et \`JOptionPane.showConfirmDialog\` avant chaque suppression, votre interface protège l’utilisateur avant même d’exécuter le SQL.
:::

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
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 8, *Composants texte & JOptionPane*, Examen Rattrapage 2026 Q1 & Q5.
- [Oracle Swing Tutorial : How to Make Dialogs (JOptionPane)](https://docs.oracle.com/javase/tutorial/uiswing/components/dialog.html)
:::`,
      examples: [
        {
          id: 'ch8-formulaire-inscription',
          title: 'Vrai formulaire Swing d’inscription User + JOptionPane (Examen Rattrapage 2026 Q1)',
          code: `import javax.swing.*;
import java.awt.*;
import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("Inscription Utilisateur — Rattrapage 2026 Q1");
            frame.setSize(520, 380);
            frame.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            frame.setLayout(new BorderLayout(10, 10));

            JPanel form = new JPanel(new GridLayout(6, 2, 8, 8));
            form.setBorder(BorderFactory.createEmptyBorder(12, 12, 6, 12));

            JTextField txtNom = new JTextField("Nadia El Fassi");
            JTextField txtLogin = new JTextField("nelfassi");
            JPasswordField txtPass = new JPasswordField("Secret2026");
            JTextField txtEmail = new JTextField("nadia@uae.ac.ma");
            JTextField txtTel = new JTextField("0612345678");
            JTextArea txtAdresse = new JTextArea("Avenue Sebta, Tétouan", 2, 18);

            form.add(new JLabel("Nom complet :")); form.add(txtNom);
            form.add(new JLabel("Login :")); form.add(txtLogin);
            form.add(new JLabel("Mot de passe :")); form.add(txtPass);
            form.add(new JLabel("Email :")); form.add(txtEmail);
            form.add(new JLabel("Téléphone :")); form.add(txtTel);
            form.add(new JLabel("Adresse :")); form.add(new JScrollPane(txtAdresse));

            JPanel btns = new JPanel(new FlowLayout(FlowLayout.CENTER, 10, 8));
            JButton btnSave = new JButton("Enregistrer");
            JButton btnClear = new JButton("Vider");
            btns.add(btnSave);
            btns.add(btnClear);

            btnSave.addActionListener(e -> {
                String nom = txtNom.getText().trim();
                String login = txtLogin.getText().trim();
                char[] raw = txtPass.getPassword();
                String pass = new String(raw);
                Arrays.fill(raw, '\\0');
                String email = txtEmail.getText().trim();

                if (nom.isEmpty() || login.isEmpty() || pass.length() < 6 || !email.contains("@") || email.contains(" ")) {
                    JOptionPane.showMessageDialog(frame, "Veuillez vérifier les informations saisies (mot de passe >= 6 car., email valide).", "Erreur", JOptionPane.ERROR_MESSAGE);
                    return;
                }
                int rep = JOptionPane.showConfirmDialog(frame, "Enregistrer l'utilisateur " + nom + " (" + login + ") ?", "Confirmation", JOptionPane.YES_NO_OPTION);
                if (rep == JOptionPane.YES_OPTION) {
                    System.out.println("[saveuser] INSERT (" + nom + ", " + login + ", " + email + ")");
                    JOptionPane.showMessageDialog(frame, "Ajouté avec succès !", "Information", JOptionPane.INFORMATION_MESSAGE);
                }
            });

            btnClear.addActionListener(e -> {
                txtNom.setText(""); txtLogin.setText(""); txtPass.setText("");
                txtEmail.setText(""); txtTel.setText(""); txtAdresse.setText("");
            });

            frame.add(form, BorderLayout.CENTER);
            frame.add(btns, BorderLayout.SOUTH);
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
            System.out.println("[JFrame] Formulaire inscription ouvert.");
        });
    }
}
`,
          expected: `[JFrame] Formulaire inscription ouvert.
`,
          note: 'Vrai formulaire Swing de l’Examen Rattrapage 2026 Q1 avec JPasswordField.getPassword() et vraies boîtes de dialogue JOptionPane exécutées en WebAssembly.'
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

:::analogie En mots simples : la sonnette et le filtre à l’entrée
- Le **composant** (\`JButton\`, \`JTextField\`) est la **sonnette** qui produit un signal (\`ActionEvent\`, \`KeyEvent\`).
- Le **Listener** est la personne qui réagit quand ça sonne.
- Un **Adapter** (\`KeyAdapter\`, \`MouseAdapter\`) est un formulaire pré-rempli : au lieu de réécrire les 5 méthodes de \`MouseListener\`, vous ne remplissez que \`mouseClicked\`.
- \`e.consume()\` agit comme un videur à l’entrée du champ texte : si la touche est une lettre dans un champ numérique, il la bloque avant qu’elle ne s’affiche.
:::

\`\`\`diagram
dir: LR
node src "Composant Source" [accent]
  sub: JButton / JTextField
node evt "Objet Event" [amber]
  sub: ActionEvent / KeyEvent
node lst "Listener / Adapter" [green]
  sub: actionPerformed / keyTyped
node res "Action ou e.consume()" [muted]
  sub: Traiter ou rejeter la saisie

src -> evt : déclenche
evt -> lst : notifie
lst -> res : exécute
\`\`\`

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
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 8, *Gestion des événements*, slides 32–40 & \`SwingJTextKeyListner.java\`.
- [Oracle Swing Tutorial : Writing Event Listeners](https://docs.oracle.com/javase/tutorial/uiswing/events/index.html)
:::`,
      examples: [
        {
          id: 'ch8-listeners-consume',
          title: 'Vraie fenêtre Swing : KeyAdapter (e.consume()), MouseAdapter et ActionListener',
          code: `import javax.swing.*;
import java.awt.*;
import java.awt.event.*;

public class Main {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("Test KeyAdapter (e.consume()) & Listeners");
            frame.setSize(520, 260);
            frame.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            frame.setLayout(new BorderLayout(10, 10));

            JPanel form = new JPanel(new GridLayout(3, 2, 8, 8));
            form.setBorder(BorderFactory.createEmptyBorder(14, 14, 8, 14));

            JTextField zoneAge = new JTextField();
            JTextField txtEmail = new JTextField();
            JLabel lblLog = new JLabel("Essayez de taper des lettres dans Âge ou un espace dans Email.");

            // KeyAdapter 1 : chiffres uniquement (cf. SwingJTextKeyListner.java)
            zoneAge.addKeyListener(new KeyAdapter() {
                @Override
                public void keyTyped(KeyEvent e) {
                    char c = e.getKeyChar();
                    if ((c < '0' || c > '9') && c != KeyEvent.VK_BACK_SPACE) {
                        e.consume();
                        lblLog.setText("e.consume() : caractère '" + c + "' bloqué dans Âge.");
                        System.out.println("[KeyAdapter] Bloqué dans zoneAge : '" + c + "'");
                    }
                }
            });

            // KeyAdapter 2 : aucun espace dans l'email (cf. GestionProfesseur.java)
            txtEmail.addKeyListener(new KeyAdapter() {
                @Override
                public void keyTyped(KeyEvent e) {
                    if (Character.isWhitespace(e.getKeyChar())) {
                        e.consume();
                        lblLog.setText("e.consume() : espace interdit dans Email.");
                        System.out.println("[KeyAdapter] Espace bloqué dans txtEmail");
                    }
                }
            });

            JButton btnValider = new JButton("Valider (ActionListener)");
            btnValider.addActionListener(e -> {
                String msg = "Âge = " + zoneAge.getText() + " | Email = " + txtEmail.getText();
                lblLog.setText("Validé : " + msg);
                System.out.println("[ActionListener] " + msg);
            });

            form.add(new JLabel("Âge (chiffres seuls) :")); form.add(zoneAge);
            form.add(new JLabel("Email (sans espaces) :")); form.add(txtEmail);
            form.add(new JLabel("Action :")); form.add(btnValider);

            lblLog.setBorder(BorderFactory.createEmptyBorder(6, 14, 10, 14));
            frame.add(form, BorderLayout.CENTER);
            frame.add(lblLog, BorderLayout.SOUTH);
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
            System.out.println("[JFrame] Listeners prêts.");
        });
    }
}
`,
          expected: `[JFrame] Listeners prêts.
`,
          note: 'Tapez des lettres dans le champ Âge ou un espace dans Email : KeyAdapter intercepte vraiment la touche et la bloque grâce à e.consume().'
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
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 8, *Composants de sélection*, Examen Normale 2026 Q2 (*StoreDB*) & TD5.
- [Oracle Swing Tutorial : A Visual Guide to Swing Components](https://docs.oracle.com/javase/tutorial/uiswing/components/componentlist.html)
:::`,
      examples: [
        {
          id: 'ch8-composants-selection-sim',
          title: 'Vraie fenêtre Swing StoreDB : JSpinner, JSlider (0–50%), JComboBox, ButtonGroup & JCheckBox',
          code: `import javax.swing.*;
import java.awt.*;

public class Main {
    record Categorie(int idCat, String nomCat) {
        @Override public String toString() { return nomCat; }
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("StoreDB — Ajout Produit (Examen Normale 2026 Q2)");
            frame.setSize(560, 390);
            frame.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            frame.setLayout(new BorderLayout(10, 10));

            JPanel form = new JPanel(new GridLayout(6, 2, 8, 8));
            form.setBorder(BorderFactory.createEmptyBorder(12, 12, 6, 12));

            JTextField txtNom = new JTextField("PC Portable");
            JSpinner spPrix = new JSpinner(new SpinnerNumberModel(5000.0, 0.0, 100000.0, 100.0));
            JSlider slPromo = new JSlider(0, 50, 20);
            slPromo.setMajorTickSpacing(10);
            slPromo.setSnapToTicks(true);
            slPromo.setPaintTicks(true);
            slPromo.setPaintLabels(true);

            JComboBox<Categorie> cbCat = new JComboBox<>(new Categorie[]{
                new Categorie(1, "Informatique"),
                new Categorie(2, "Périphériques"),
                new Categorie(3, "Réseaux")
            });

            JRadioButton rbNeuf = new JRadioButton("Neuf", true);
            JRadioButton rbOcc = new JRadioButton("Reconditionné");
            ButtonGroup grp = new ButtonGroup();
            grp.add(rbNeuf); grp.add(rbOcc);
            JPanel pEtat = new JPanel(new FlowLayout(FlowLayout.LEFT, 6, 0));
            pEtat.add(rbNeuf); pEtat.add(rbOcc);

            JCheckBox chkGarantie = new JCheckBox("Extension garantie 2 ans", true);

            JLabel lblNet = new JLabel("", SwingConstants.CENTER);
            lblNet.setFont(new Font("SansSerif", Font.BOLD, 14));

            Runnable recalc = () -> {
                double prix = ((Number) spPrix.getValue()).doubleValue();
                int promo = slPromo.getValue();
                double net = prix * (1.0 - promo / 100.0);
                Categorie c = (Categorie) cbCat.getSelectedItem();
                lblNet.setText(String.format("Prix net : %.2f DH (-%d%%) · %s", net, promo, c));
            };

            spPrix.addChangeListener(e -> recalc.run());
            slPromo.addChangeListener(e -> recalc.run());
            cbCat.addActionListener(e -> recalc.run());
            recalc.run();

            JButton btnAdd = new JButton("Ajouter le produit");
            btnAdd.addActionListener(e -> {
                Categorie c = (Categorie) cbCat.getSelectedItem();
                String msg = txtNom.getText() + " | " + lblNet.getText() + " | " + (rbNeuf.isSelected() ? "Neuf" : "Reconditionné") + (chkGarantie.isSelected() ? " + Garantie" : "");
                System.out.println("[StoreDB] " + msg + " (idCat=" + c.idCat() + ")");
                JOptionPane.showMessageDialog(frame, msg, "Produit prêt pour StoreDB", JOptionPane.INFORMATION_MESSAGE);
            });

            form.add(new JLabel("Nom du produit :")); form.add(txtNom);
            form.add(new JLabel("Prix DH (JSpinner) :")); form.add(spPrix);
            form.add(new JLabel("Promo % (JSlider) :")); form.add(slPromo);
            form.add(new JLabel("Catégorie (JComboBox) :")); form.add(cbCat);
            form.add(new JLabel("État (ButtonGroup) :")); form.add(pEtat);
            form.add(new JLabel("Option (JCheckBox) :")); form.add(chkGarantie);

            JPanel south = new JPanel(new BorderLayout(6, 6));
            south.setBorder(BorderFactory.createEmptyBorder(4, 12, 12, 12));
            south.add(lblNet, BorderLayout.NORTH);
            south.add(btnAdd, BorderLayout.SOUTH);

            frame.add(form, BorderLayout.CENTER);
            frame.add(south, BorderLayout.SOUTH);
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
            System.out.println("[StoreDB] Fenêtre Swing ouverte.");
        });
    }
}
`,
          expected: `[StoreDB] Fenêtre Swing ouverte.
`,
          note: 'Vraie interface Swing de StoreDB (Examen Normale 2026 Q2) avec JSpinner, JSlider gradué 0–50 % (pas de 10 %), JComboBox<Categorie>, ButtonGroup et JCheckBox en WebAssembly.'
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

:::analogie En mots simples : la vitrine et le classeur
- **\`JTable\`** est uniquement la **vitrine** qui dessine les lignes et colonnes à l’écran.
- **\`DefaultTableModel\`** est le **classeur** qui stocke réellement les données (\`addRow\`, \`setValueAt\`, \`removeRow\`).
- **\`TableRowSorter\`** est une **loupe** entre les deux : si vous filtrez la vitrine, la ligne 0 affichée n’est plus forcément la ligne 0 du classeur, d’où l’appel indispensable à \`convertRowIndexToModel()\`.
:::

## Configuration complète d’une \`JTable\` (modèle \`GestionProfesseur.java\`)

\`\`\`diagram
dir: LR
node db "MySQL (INNER JOIN)" [green]
  sub: ResultSet (nom département)
node mod "DefaultTableModel" [accent]
  sub: addRow · setValueAt · removeRow
node sort "TableRowSorter" [amber]
  sub: RowFilter.regexFilter()
node tbl "JScrollPane(JTable)" [muted]
  sub: Affichage + sélection ligne

db -> mod : loadproduct()
mod -> sort : données
sort -> tbl : lignes filtrées
tbl -> mod : convertRowIndexToModel()
\`\`\`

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
:::

:::refs Références cours & documentation
- **Cours Pr. Otman Abdoun (FST Tétouan)** : Chapitre 8, *JTable, DefaultTableModel & RowFilter*, slides 41–48, TD5 & Examen Normale 2026 Q4.
- [Oracle Swing Tutorial : How to Use Tables (JTable)](https://docs.oracle.com/javase/tutorial/uiswing/components/table.html)
:::

:::source Support officiel · CH8 Swing (Diapo 25)
- assets/java/cours/ch8-p25-jtable.webp | Diapo 25 : JTable et recherche dynamique
:::`,
      examples: [
        {
          id: 'ch8-jtable-crud-sim',
          title: 'Vraie JTable Swing + DefaultTableModel + RowFilter CRUD (exécutable en WebAssembly)',
          code: `import javax.swing.*;
import javax.swing.event.*;
import javax.swing.table.*;
import java.awt.*;
import java.util.regex.Pattern;

public class Main {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("GestionProfesseur — JTable + RowFilter CRUD");
            frame.setSize(680, 440);
            frame.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            frame.setLayout(new BorderLayout(8, 8));

            String[] cols = {"ID", "Nom", "Spécialité", "Département"};
            DefaultTableModel model = new DefaultTableModel(cols, 0) {
                @Override public boolean isCellEditable(int r, int c) { return false; }
            };
            model.addRow(new Object[]{1, "Abdoun", "Génie Logiciel", "Informatique"});
            model.addRow(new Object[]{2, "El Amrani", "Analyse", "Mathématiques"});
            model.addRow(new Object[]{3, "Bennani", "Java & IA", "Informatique"});

            JTable table = new JTable(model);
            table.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
            TableRowSorter<DefaultTableModel> sorter = new TableRowSorter<>(model);
            table.setRowSorter(sorter);

            JTextField txtNom = new JTextField(12);
            JTextField txtSpec = new JTextField(12);
            JComboBox<String> cbDep = new JComboBox<>(new String[]{"Informatique", "Mathématiques", "Physique"});
            JTextField txtFilter = new JTextField(18);
            final int[] nextId = {4};

            // Sélection d'une ligne -> convertRowIndexToModel
            table.getSelectionModel().addListSelectionListener(e -> {
                if (!e.getValueIsAdjusting() && table.getSelectedRow() != -1) {
                    int mr = table.convertRowIndexToModel(table.getSelectedRow());
                    txtNom.setText(String.valueOf(model.getValueAt(mr, 1)));
                    txtSpec.setText(String.valueOf(model.getValueAt(mr, 2)));
                    cbDep.setSelectedItem(String.valueOf(model.getValueAt(mr, 3)));
                }
            });

            // Filtrage dynamique RowFilter
            txtFilter.getDocument().addDocumentListener(new DocumentListener() {
                void apply() {
                    String q = txtFilter.getText().trim();
                    sorter.setRowFilter(q.isEmpty() ? null : RowFilter.regexFilter("(?i)" + Pattern.quote(q)));
                }
                public void insertUpdate(DocumentEvent e) { apply(); }
                public void removeUpdate(DocumentEvent e) { apply(); }
                public void changedUpdate(DocumentEvent e) { apply(); }
            });

            JButton btnAdd = new JButton("Ajouter");
            btnAdd.addActionListener(e -> {
                if (txtNom.getText().trim().isEmpty()) return;
                model.addRow(new Object[]{nextId[0]++, txtNom.getText().trim(), txtSpec.getText().trim(), cbDep.getSelectedItem()});
                System.out.println("[JTable] addRow : " + txtNom.getText().trim());
                txtNom.setText(""); txtSpec.setText("");
            });

            JButton btnUpd = new JButton("Modifier");
            btnUpd.addActionListener(e -> {
                int vr = table.getSelectedRow();
                if (vr == -1) return;
                int mr = table.convertRowIndexToModel(vr);
                model.setValueAt(txtNom.getText().trim(), mr, 1);
                model.setValueAt(txtSpec.getText().trim(), mr, 2);
                model.setValueAt(cbDep.getSelectedItem(), mr, 3);
                System.out.println("[JTable] setValueAt ligne modèle #" + mr);
            });

            JButton btnDel = new JButton("Supprimer");
            btnDel.addActionListener(e -> {
                int vr = table.getSelectedRow();
                if (vr == -1) return;
                int mr = table.convertRowIndexToModel(vr);
                if (JOptionPane.showConfirmDialog(frame, "Supprimer " + model.getValueAt(mr, 1) + " ?", "Confirmation", JOptionPane.YES_NO_OPTION) == JOptionPane.YES_OPTION) {
                    System.out.println("[JTable] removeRow #" + mr);
                    model.removeRow(mr);
                }
            });

            JPanel form = new JPanel(new FlowLayout(FlowLayout.LEFT, 6, 6));
            form.add(new JLabel("Nom:")); form.add(txtNom);
            form.add(new JLabel("Spécialité:")); form.add(txtSpec);
            form.add(cbDep); form.add(btnAdd); form.add(btnUpd); form.add(btnDel);

            JPanel search = new JPanel(new FlowLayout(FlowLayout.LEFT, 6, 4));
            search.add(new JLabel("Filtrer (RowFilter) :")); search.add(txtFilter);

            JPanel north = new JPanel(new BorderLayout());
            north.add(form, BorderLayout.NORTH);
            north.add(search, BorderLayout.SOUTH);

            frame.add(north, BorderLayout.NORTH);
            frame.add(new JScrollPane(table), BorderLayout.CENTER);
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
            System.out.println("[JTable] GestionProfesseur CRUD ouvert.");
        });
    }
}
`,
          expected: `[JTable] GestionProfesseur CRUD ouvert.
`,
          note: 'Vraie JTable Swing avec DefaultTableModel, filtrage temps réel TableRowSorter/RowFilter, convertRowIndexToModel et opérations CRUD exécutées dans OpenJDK 17 WebAssembly.'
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

:::enonce Série N° 5 (TD 5), Interfaces Graphiques Swing/AWT & Profils Utilisateurs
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

### Q3 : Ajout de produit, addproduct() (3 pts)
Lire et valider les champs, insérer dans \`Produit\`, mettre à jour la \`JTable\`, confirmer ou faire un \`rollback()\` en cas d'erreur.

### Q4 : Chargement des produits, loadproduct() (2 pts)
Récupérer tous les produits en affichant \`NomCat\` au lieu de \`RefCategorie\` dans un \`DefaultTableModel\`.

### Q5 : Importation Excel, importproducts() (2 pts)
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
:::

:::source Énoncés officiels · Examen Normale & Rattrapage Java 2026
- assets/java/tds/exam-normale-2026-p1.webp | Examen Normale Java 2026 (p. 1)
- assets/java/tds/exam-normale-2026-p2.webp | Examen Normale Java 2026 (p. 2)
- assets/java/tds/exam-ratt-2026-p1.webp | Examen Rattrapage Java 2026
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
