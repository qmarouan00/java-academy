/* ==========================================================================
   Java Academy — État spécifique au cours Java, modèles de projet, persistance
   Dépend de js/core/runtime.js (utilitaires, palettes, polices, progression).
   ========================================================================== */
(function (JA) {
  'use strict';

  /* --------------------------- Playground par défaut ----------------------- */
  JA.DEFAULT_MAIN = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        System.out.print("Entrez votre prénom : ");
        String prenom = sc.nextLine();

        System.out.println(DatabaseUtils.repeter("=", 42));
        System.out.println("Bonjour, " + prenom + " !");
        System.out.println("Bienvenue dans le studio Java Academy.");
        System.out.println(DatabaseUtils.repeter("=", 42));
    }
}
`;

  JA.DEFAULT_EXTRA = `/**
 * Classe utilitaire du projet (dans le même dossier src/).
 */
public class DatabaseUtils {

    /** Répète un texte un certain nombre de fois. */
    public static String repeter(String texte, int fois) {
        return texte.repeat(Math.max(0, fois));
    }
}
`;

  JA.DEFAULT_STDIN = 'Yassine';
  JA.DEFAULT_EXPECTED =
    'Entrez votre prénom : ' + '='.repeat(42) + '\n' +
    'Bonjour, Yassine !\n' +
    'Bienvenue dans le studio Java Academy.\n' +
    '='.repeat(42) + '\n';

  JA.makeDefaultBaseline = function () {
    const files = {
      'src/Main.java': JA.DEFAULT_MAIN,
      'src/DatabaseUtils.java': JA.DEFAULT_EXTRA
    };
    return {
      exampleId: 'demo',
      projectName: 'java-demo',
      title: 'Démo · Scanner & DatabaseUtils',
      files: Object.assign({}, files),
      order: ['src/Main.java', 'src/DatabaseUtils.java'],
      folders: ['src'],
      stdin: JA.DEFAULT_STDIN,
      expected: JA.DEFAULT_EXPECTED
    };
  };

  /* --------------------------- Modèles de projet --------------------------- */
  JA.PROJECT_TEMPLATES = {
    blank: {
      projectName: 'mon-projet-java',
      title: 'Projet minimal',
      folders: ['src'],
      order: ['src/Main.java'],
      files: {
        'src/Main.java':
`public class Main {
    public static void main(String[] args) {
        System.out.println("Bonjour depuis mon projet Java.");
    }
}
`
      },
      stdin: '',
      expected: ''
    },
    poo: {
      projectName: 'gestion-etudiants',
      title: 'Projet POO · models & services',
      folders: ['src', 'src/models', 'src/services'],
      order: ['src/Main.java', 'src/models/Etudiant.java', 'src/services/ClasseService.java'],
      files: {
        'src/Main.java':
`import models.Etudiant;
import services.ClasseService;

public class Main {
    public static void main(String[] args) {
        ClasseService service = new ClasseService();
        service.ajouter(new Etudiant("Amina", 16.5));
        service.ajouter(new Etudiant("Yassine", 14.0));
        service.ajouter(new Etudiant("Lina", 18.0));

        service.afficherTous();
        System.out.printf("Moyenne de la classe : %.2f / 20%n", service.moyenne());
    }
}
`,
        'src/models/Etudiant.java':
`package models;

public class Etudiant {
    private final String nom;
    private final double note;

    public Etudiant(String nom, double note) {
        this.nom = nom;
        this.note = note;
    }

    public String getNom() {
        return nom;
    }

    public double getNote() {
        return note;
    }

    @Override
    public String toString() {
        return nom + " (" + note + "/20)";
    }
}
`,
        'src/services/ClasseService.java':
`package services;

import java.util.ArrayList;
import java.util.List;
import models.Etudiant;

public class ClasseService {
    private final List<Etudiant> etudiants = new ArrayList<>();

    public void ajouter(Etudiant e) {
        etudiants.add(e);
    }

    public double moyenne() {
        if (etudiants.isEmpty()) return 0.0;
        double somme = 0.0;
        for (Etudiant e : etudiants) {
            somme += e.getNote();
        }
        return somme / etudiants.size();
    }

    public void afficherTous() {
        for (Etudiant e : etudiants) {
            System.out.println("- " + e);
        }
    }
}
`
      },
      stdin: '',
      expected: ''
    },
    io: {
      projectName: 'lecture-fichiers',
      title: 'Projet Fichiers · NIO.2',
      folders: ['src', 'data'],
      order: ['src/Main.java', 'data/notes.txt'],
      files: {
        'src/Main.java':
`import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class Main {
    public static void main(String[] args) throws IOException {
        List<String> lignes = Files.readAllLines(Path.of("data/notes.txt"));
        System.out.println("Lignes lues : " + lignes.size());
        for (String ligne : lignes) {
            System.out.println("  > " + ligne);
        }
    }
}
`,
        'data/notes.txt':
`Java 17 LTS
Collections et Streams
Programmation Orientee Objet
`
      },
      stdin: '',
      expected: ''
    },
    swing: {
      projectName: 'gestion-universitaire-swing',
      title: 'Projet GUI Swing · JFrame & JTable',
      folders: ['src'],
      order: ['src/Main.java'],
      files: {
        'src/Main.java':
`import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;

public class Main {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                UIManager.setLookAndFeel("javax.swing.plaf.nimbus.NimbusLookAndFeel");
            } catch (Exception ignored) {}

            JFrame frame = new JFrame("Gestion Universitaire — FS Tétouan");
            frame.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            frame.setSize(680, 420);
            frame.setLayout(new BorderLayout(8, 8));

            // Formulaire (GridLayout)
            JPanel form = new JPanel(new GridLayout(3, 2, 8, 8));
            form.setBorder(BorderFactory.createEmptyBorder(10, 10, 6, 10));
            JTextField txtNom = new JTextField();
            JTextField txtSpec = new JTextField();
            JComboBox<String> cbDep = new JComboBox<>(new String[]{"Informatique", "Mathématiques", "Physique"});
            form.add(new JLabel("Nom du professeur :"));
            form.add(txtNom);
            form.add(new JLabel("Spécialité :"));
            form.add(txtSpec);
            form.add(new JLabel("Département :"));
            form.add(cbDep);

            // Boutons (FlowLayout)
            JPanel actions = new JPanel(new FlowLayout(FlowLayout.CENTER, 8, 4));
            JButton btnAdd = new JButton("Ajouter");
            JButton btnDel = new JButton("Supprimer sélection");
            actions.add(btnAdd);
            actions.add(btnDel);

            JPanel north = new JPanel(new BorderLayout());
            north.add(form, BorderLayout.CENTER);
            north.add(actions, BorderLayout.SOUTH);

            // JTable + DefaultTableModel
            DefaultTableModel model = new DefaultTableModel(new String[]{"ID", "Nom", "Spécialité", "Département"}, 0);
            model.addRow(new Object[]{1, "Abdoun", "Génie Logiciel", "Informatique"});
            model.addRow(new Object[]{2, "El Idrissi", "Analyse", "Mathématiques"});
            JTable table = new JTable(model);
            final int[] nextId = {3};

            btnAdd.addActionListener(e -> {
                String nom = txtNom.getText().trim();
                String spec = txtSpec.getText().trim();
                if (nom.isEmpty() || spec.isEmpty()) {
                    JOptionPane.showMessageDialog(frame, "Veuillez renseigner le nom et la spécialité.", "Validation", JOptionPane.WARNING_MESSAGE);
                    return;
                }
                model.addRow(new Object[]{nextId[0]++, nom, spec, cbDep.getSelectedItem()});
                System.out.println("[Swing] Professeur ajouté : " + nom + " (" + cbDep.getSelectedItem() + ")");
                txtNom.setText("");
                txtSpec.setText("");
            });

            btnDel.addActionListener(e -> {
                int row = table.getSelectedRow();
                if (row == -1) {
                    JOptionPane.showMessageDialog(frame, "Sélectionnez une ligne à supprimer.");
                    return;
                }
                int rep = JOptionPane.showConfirmDialog(frame, "Confirmer la suppression ?", "Confirmation", JOptionPane.YES_NO_OPTION);
                if (rep == JOptionPane.YES_OPTION) {
                    System.out.println("[Swing] Ligne supprimée : " + model.getValueAt(row, 1));
                    model.removeRow(row);
                }
            });

            frame.add(north, BorderLayout.NORTH);
            frame.add(new JScrollPane(table), BorderLayout.CENTER);
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
        });
    }
}
`
      },
      stdin: '',
      expected: ''
    }
  };

  JA.DEFAULT_SETTINGS = {
    provider: 'auto',
    pistonUrl: 'https://emkc.org/api/v2/piston',
    pistonVersion: '15.0.2'
  };

  JA.TINY_PROGRAM = 'public class Main {\n    public static void main(String[] args) {\n        System.out.print("ok");\n    }\n}\n';

  const STORAGE_KEY = 'java-academy:state:v1';
  const ONBOARDING_KEY = 'java-academy:onboarding-dismissed:v1';
  JA.STORAGE_KEY = STORAGE_KEY;
  JA.ONBOARDING_KEY = ONBOARDING_KEY;
  JA.SAVE_DEBOUNCE_MS = 220;

  /* ------------------------- Normalisation du cours ------------------------ */
  JA.pillarFor = function (number) {
    if (number <= 3) return { id: 'core', label: 'Pilier 1 · Core Java et POO' };
    if (number <= 6) return { id: 'advanced', label: 'Pilier 2 · Java avancé et données' };
    return { id: 'enterprise', label: 'Pilier 3 · Java entreprise et applications' };
  };

  const sortedChapters = (Array.isArray(window.JAVA_ACADEMY_CHAPTERS) ? window.JAVA_ACADEMY_CHAPTERS.slice() : [])
    .sort(function (a, b) { return (a.number || 0) - (b.number || 0); });
  JA.indexCourse(sortedChapters, { warnDuplicateExamples: true });

  /* --------------------------------- État ---------------------------------- */
  JA.state = {
    chapterIndex: 0,
    activeTopicId: null,
    completed: [],
    theme: 'light',
    palette: 'daylight',
    monoFont: 'ibm-plex',
    editorFontSize: 13,
    codeColor: true,
    settings: Object.assign({}, JA.DEFAULT_SETTINGS),
    sidebarCollapsed: true,
    sidebarFilter: 'all',
    workspaceMode: 'split',
    explorerOpen: true,
    explorerWidth: 215,
    consoleHeight: 250,
    consoleCollapsed: false,
    consoleTab: 'console', // 'console' | 'terminal' | 'problems' | 'uml' | 'history'
    stdinOpen: false,
    cliArgs: '',
    openChapters: {},
    courseWidth: null,
    revisionMode: false,
    expandedTopics: {},
    projectName: 'java-demo',
    codeByFile: {},
    filesOrder: ['src/Main.java'],
    openTabs: ['src/Main.java'],
    folders: ['src'],
    expandedFolders: { src: true },
    selectedFolder: 'src',
    activeTab: 'src/Main.java',
    mainClass: '',
    stdin: '',
    baseline: null,
    mobileView: 'course',
    running: false
  };

  JA.runtime = {
    localAvailable: false,
    localMultiFile: false,
    localJavaVersion: null,
    localHealthError: null,
    lastOutputText: '',
    searchResults: [],
    searchSelected: -1,
    editorPos: {},
    saveTimer: null,
    spySuppressUntil: 0,
    toastTimer: null,
    dragState: null,
    consoleDrag: null,
    editor: null,
    inlineFormMode: null
  };

  JA.loadState = function () {
    let saved = null;
    let shared = null;
    try {
      const rawSaved = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, STORAGE_KEY) : localStorage.getItem(STORAGE_KEY);
      saved = JSON.parse(rawSaved || 'null');
      shared = JSON.parse(localStorage.getItem('academy:appearance:v1') || localStorage.getItem('academy:theme:v1') || 'null');
    } catch (_e) {
      saved = null;
    }
    const s = saved && typeof saved === 'object' ? saved : {};
    const g = shared && typeof shared === 'object' ? shared : {};
    const st = JA.state;

    st.chapterIndex = (Number.isInteger(s.chapterIndex) && s.chapterIndex >= 0 && s.chapterIndex < JA.COURSE.length) ? s.chapterIndex : 0;

    const validTopicIds = new Set();
    JA.COURSE.forEach(function (ch) { ch.topics.forEach(function (t) { validTopicIds.add(t.id); }); });
    st.completed = Array.isArray(s.completed)
      ? Array.from(new Set(s.completed.filter(function (x) { return typeof x === 'string' && validTopicIds.has(x); })))
      : [];

    const pal = (g.palette && JA.PALETTES[g.palette]) ? g.palette : (s.palette && JA.PALETTES[s.palette] ? s.palette : null);
    if (pal) {
      st.palette = pal;
      st.theme = JA.PALETTES[pal].theme;
    } else {
      st.theme = s.theme === 'light' ? 'light' : 'dark';
      st.palette = st.theme === 'dark' ? 'obsidian' : 'daylight';
    }

    st.settings = Object.assign({}, JA.DEFAULT_SETTINGS, (s.settings && typeof s.settings === 'object') ? s.settings : {});
    if (['auto', 'local', 'judge0', 'piston', 'offline'].indexOf(st.settings.provider) === -1) st.settings.provider = 'auto';
    if (typeof st.settings.pistonUrl !== 'string') st.settings.pistonUrl = JA.DEFAULT_SETTINGS.pistonUrl;
    if (typeof st.settings.pistonVersion !== 'string') st.settings.pistonVersion = JA.DEFAULT_SETTINGS.pistonVersion;

    st.sidebarCollapsed = typeof s.sidebarCollapsed === 'boolean' ? s.sidebarCollapsed : true;
    st.sidebarFilter = ['all', 'todo', 'checkpoint'].indexOf(s.sidebarFilter) !== -1 ? s.sidebarFilter : 'all';
    st.workspaceMode = ['course', 'split', 'studio'].indexOf(s.workspaceMode) !== -1 ? s.workspaceMode : 'split';
    const mono = (g.monoFont && JA.MONO_FONTS[g.monoFont]) ? g.monoFont : (s.monoFont && JA.MONO_FONTS[s.monoFont] ? s.monoFont : 'ibm-plex');
    st.monoFont = mono;
    const fSize = typeof g.editorFontSize === 'number' ? g.editorFontSize : s.editorFontSize;
    st.editorFontSize = (typeof fSize === 'number' && fSize >= 12 && fSize <= 16) ? Math.round(fSize) : 13;
    if (typeof g.codeColor === 'boolean') st.codeColor = g.codeColor;
    else if (typeof s.codeColor === 'boolean') st.codeColor = s.codeColor;
    st.codeColor = typeof s.codeColor === 'boolean' ? s.codeColor : true;
    st.explorerOpen = typeof s.explorerOpen === 'boolean' ? s.explorerOpen : true;
    st.explorerWidth = (typeof s.explorerWidth === 'number' && s.explorerWidth >= 176 && s.explorerWidth <= 340) ? Math.round(s.explorerWidth) : 215;
    st.consoleHeight = (typeof s.consoleHeight === 'number' && s.consoleHeight >= 110 && s.consoleHeight <= 520) ? s.consoleHeight : 250;
    st.consoleCollapsed = typeof s.consoleCollapsed === 'boolean' ? s.consoleCollapsed : false;
    st.consoleTab = ['console', 'terminal', 'problems', 'uml', 'history'].indexOf(s.consoleTab) !== -1 ? s.consoleTab : 'console';
    st.stdinOpen = !!s.stdinOpen;
    st.cliArgs = typeof s.cliArgs === 'string' ? s.cliArgs : '';
    st.openChapters = (s.openChapters && typeof s.openChapters === 'object') ? s.openChapters : {};
    st.courseWidth = (typeof s.courseWidth === 'number' && s.courseWidth >= 0.25 && s.courseWidth <= 0.75) ? s.courseWidth : null;
    st.revisionMode = !!s.revisionMode;
    st.expandedTopics = {};
    if (s.expandedTopics && typeof s.expandedTopics === 'object') {
      Object.keys(s.expandedTopics).forEach(function (k) {
        if (s.expandedTopics[k] === true && validTopicIds.has(k)) st.expandedTopics[k] = true;
      });
    }

    // --- Baseline ---
    let baseline = null;
    if (s.baseline && s.baseline.files && Array.isArray(s.baseline.order) && s.baseline.order.length) {
      const validOrder = s.baseline.order.filter(function (n) { return typeof n === 'string' && typeof s.baseline.files[n] === 'string'; });
      if (validOrder.length) {
        baseline = {
          exampleId: s.baseline.exampleId || null,
          projectName: typeof s.baseline.projectName === 'string' ? s.baseline.projectName : 'java-demo',
          title: typeof s.baseline.title === 'string' ? s.baseline.title : 'Exemple',
          files: {},
          order: validOrder,
          folders: Array.isArray(s.baseline.folders) ? s.baseline.folders.slice() : JA.collectParentFolders(validOrder),
          stdin: typeof s.baseline.stdin === 'string' ? s.baseline.stdin : '',
          expected: typeof s.baseline.expected === 'string' ? s.baseline.expected : ''
        };
        validOrder.forEach(function (n) { baseline.files[n] = s.baseline.files[n]; });
      }
    }
    if (!baseline) baseline = JA.makeDefaultBaseline();
    st.baseline = baseline;

    // --- Fichiers et dossiers du projet ---
    const code = {};
    const order = [];
    if (s.codeByFile && typeof s.codeByFile === 'object' && Array.isArray(s.filesOrder) && s.filesOrder.length) {
      const seen = new Set();
      s.filesOrder.forEach(function (n) {
        if (typeof n === 'string' && !seen.has(n) && typeof s.codeByFile[n] === 'string') {
          seen.add(n);
          code[n] = s.codeByFile[n];
          order.push(n);
        }
      });
    }
    if (!order.length) {
      baseline.order.forEach(function (n) { order.push(n); code[n] = baseline.files[n]; });
    }
    st.filesOrder = order;
    st.codeByFile = code;
    st.projectName = typeof s.projectName === 'string' && s.projectName.trim() ? s.projectName.trim() : (baseline.projectName || 'java-demo');

    const folderSet = new Set(JA.collectParentFolders(order));
    if (Array.isArray(s.folders)) {
      s.folders.forEach(function (f) {
        const clean = JA.cleanPath(f);
        if (clean) {
          folderSet.add(clean);
          JA.collectParentFolders([clean]).forEach(function (p) { folderSet.add(p); });
        }
      });
    }
    st.folders = Array.from(folderSet).sort();

    st.expandedFolders = (s.expandedFolders && typeof s.expandedFolders === 'object') ? Object.assign({}, s.expandedFolders) : {};
    st.folders.forEach(function (f) {
      if (typeof st.expandedFolders[f] !== 'boolean') st.expandedFolders[f] = true;
    });

    st.selectedFolder = (typeof s.selectedFolder === 'string' && (s.selectedFolder === '' || folderSet.has(s.selectedFolder)))
      ? s.selectedFolder
      : (folderSet.has('src') ? 'src' : '');

    // Onglets ouverts
    let openTabs = Array.isArray(s.openTabs)
      ? s.openTabs.filter(function (t) { return order.indexOf(t) !== -1; })
      : order.slice(0, 6);
    if (!openTabs.length && order.length) openTabs = [order[0]];
    st.openTabs = openTabs;

    st.activeTab = (typeof s.activeTab === 'string' && order.indexOf(s.activeTab) !== -1) ? s.activeTab : openTabs[0];
    if (st.openTabs.indexOf(st.activeTab) === -1 && st.activeTab) st.openTabs.unshift(st.activeTab);

    st.mainClass = typeof s.mainClass === 'string' ? s.mainClass : '';
    st.stdin = typeof s.stdin === 'string' ? s.stdin : baseline.stdin;

    // --- Chapitre et sujet actifs ---
    const ch = JA.COURSE[st.chapterIndex];
    if (ch) {
      st.openChapters[ch.id] = true;
      const valid = ch.topics.some(function (t) { return t.id === s.activeTopicId; });
      st.activeTopicId = valid ? s.activeTopicId : ((ch.topics[0] && ch.topics[0].id) || null);
    }
    st.mobileView = 'course';
    st.running = false;
    return st;
  };

  JA.saveState = function () {
    const st = JA.state;
    const data = {
      chapterIndex: st.chapterIndex,
      activeTopicId: st.activeTopicId,
      completed: st.completed,
      theme: st.theme,
      palette: st.palette,
      monoFont: st.monoFont,
      editorFontSize: st.editorFontSize,
      settings: st.settings,
      sidebarCollapsed: st.sidebarCollapsed,
      sidebarFilter: st.sidebarFilter,
      workspaceMode: st.workspaceMode,
      explorerOpen: st.explorerOpen,
      explorerWidth: st.explorerWidth,
      consoleHeight: st.consoleHeight,
      consoleCollapsed: st.consoleCollapsed,
      consoleTab: st.consoleTab,
      stdinOpen: st.stdinOpen,
      cliArgs: st.cliArgs,
      openChapters: st.openChapters,
      courseWidth: st.courseWidth,
      revisionMode: st.revisionMode,
      expandedTopics: st.expandedTopics,
      projectName: st.projectName,
      codeByFile: st.codeByFile,
      filesOrder: st.filesOrder,
      openTabs: st.openTabs,
      folders: st.folders,
      expandedFolders: st.expandedFolders,
      selectedFolder: st.selectedFolder,
      activeTab: st.activeTab,
      mainClass: st.mainClass,
      stdin: st.stdin,
      baseline: st.baseline
    };
    try {
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, STORAGE_KEY, JSON.stringify(data));
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      const sharedAppearance = JSON.stringify({
        palette: st.palette,
        theme: st.theme,
        monoFont: st.monoFont,
        editorFontSize: st.editorFontSize,
        codeColor: st.codeColor
      });
      localStorage.setItem('academy:appearance:v1', sharedAppearance);
      localStorage.setItem('academy:theme:v1', sharedAppearance);
    } catch (_e) { /* stockage indisponible */ }
    if (JA.LSP && JA.LSP.scheduleSync) JA.LSP.scheduleSync();
  };
})(window.JA = window.JA || {});
