<div align="center">

# ☕ Java Academy

**Plateforme interactive d'apprentissage et de préparation aux examens universitaires de Java**

10 modules · 73 sujets détaillés · 73 exemples exécutables · Studio Java multi-fichiers · LSP · Tuteur IA (Groq) · App Desktop Tauri

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Java](https://img.shields.io/badge/JDK-17%2B-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://adoptium.net/)
[![Tauri](https://img.shields.io/badge/Desktop-Tauri%20v2-24C8D8?style=flat-square&logo=tauri&logoColor=white)](desktop/README.md)
[![License](https://img.shields.io/badge/Licence-MIT-blue?style=flat-square)](package.json)

</div>

---

Le contenu est aligné sur le cours **Java — Licence IIDL S5, FST Tétouan (Pr. Otman ABDOUN)** :
- **Élément 1** : fondamentaux de Java, POO et API avancée
- **Élément 2** : bases de données, SQL, JDBC, transactions et sécurité
- **Élément 3** : IHM, Swing, architecture MVC/DAO et JavaFX
- **TD 1 à 5** et **sujets d'examen 2026** (session normale et rattrapage) avec corrigés verrouillés dépliables en un clic

---

## 📸 Aperçu

### Espace de travail — Thème sombre (`Obsidian`)
![Java Academy — thème sombre](assets/preview-dark.png)

### Tuteur IA contextuel & schémas dynamiques (`/visualize`)
![Java Academy — Tuteur IA et schéma SVG dynamique](assets/preview-ai-tutor.png)

### Thème clair (`Daylight`) & Vue mobile
| Thème clair | Mobile (Cours / Studio) |
|---|---|
| ![Java Academy — thème clair](assets/preview-light.png) | ![Java Academy — mobile](assets/preview-mobile.png) |

### Page d'accueil (`landing.html`)
![Java Academy — page d'accueil](assets/preview-landing.png)

---

## ✨ Fonctionnalités principales

### 📚 Apprentissage progressif & contenu structuré
- **Divulgation progressive** : chaque sujet présente d'abord **« L'essentiel »**, tandis que les explications approfondies, syntaxes et pièges sont repliés derrière **« Approfondir le sujet »** (tout en restant indexés pour la recherche).
- **Mode révision (`Essentiel seul`)** : replie en un clic tous les approfondissements et blocs de code pour réviser rapidement avant l'examen.
- **Schémas SVG interactifs** : les 21 diagrammes pédagogiques des chapitres 1 à 10 sont rendus en SVG vectoriels adaptés automatiquement au thème actif.
- **Cartes TD & Examens 2026** : les checkpoints de fin de chapitre (`-td-examen`) séparent clairement les exercices de TD et les sujets d'examen, avec **corrigés verrouillés dépliables en un clic**.
- **Cartes d'exemples compactes** : boutons *Code*, *Charger* et *Exécuter* accessibles directement depuis la leçon.

### 💻 Studio Java multi-fichiers & LSP réel
- **Workbench IDE** : onglets multi-fichiers (`Main.java`, `DatabaseUtils.java`, packages…), sélection de la classe principale, arborescence complète, création/renommage/suppression inline, modèles de projet, import/export JSON et ouverture de dossier local.
- **Éditeur Monaco** (avec repli textarea synchronisé) : coloration syntaxique, numéros de ligne, indentation `Tab` / `Maj + Tab`, plein écran, indicateur de fichier modifié et exécution par `Ctrl + Entrée`.
- **Assistance Java réelle via LSP (`jdtls`)** : pont WebSocket → stdio (`/lsp/java`, `lsp/bridge.js` + `lsp/ws.js`) lançant **Eclipse JDT LS** pour l'autocomplétion, la documentation au survol et les diagnostics temps réel (sans dépendance VS Code).
- **Simulation de `Scanner` & console pédagogique** : entrée standard (`System.in`), stdout/stderr, durée d'exécution, indices contextuels sur les erreurs fréquentes (`NullPointerException`, `InputMismatchException`, classe `public`…) et badge **« Sortie conforme à l'attendu »**.

### 🤖 Tuteur IA contextuel (Groq) & schémas dynamiques
- **Aide contextuelle intégrée** : sélectionnez un passage du cours ou une erreur console pour obtenir une explication ciblée, ou ouvrez le panneau complet ancré / flottant / agrandi.
- **Routage de modèles Auto / Manuel** : sélection automatique selon la question ou choix manuel parmi les modèles Groq configurés.
- **Commande `/visualize`** : autocomplétion slash permettant de générer des **schémas SVG interactifs à la demande** directement dans le fil de discussion (avec vue agrandie).
- **Rendu Markdown natif** : coloration Java et bouton *Copier* sur chaque bloc de code.

### 🎨 Interface, thèmes & navigation
- **Modes d'affichage** : *Cours*, *Scindé* (avec séparateur redimensionnable) ou *Studio*.
- **Tiroir latéral de navigation** : accès aux 10 modules, filtres, coches de complétion, anneau/barre de progression globale et progression de lecture.
- **Palette de commandes (`Ctrl + K`) & recherche globale (`/`)** : recherche insensible à la casse et aux accents avec extraits contextuels, ouverture automatique des sections repliées et navigation clavier.
- **20 palettes sombre & clair** (`Obsidian`, `Roast`, `Forest`, `Midnight`, `Dusk`, `Carbon`, `Solar`, `Wine`, `Lagoon`, `Ember`, `Daylight`, `Cahier`, `Sage`, `Mist`, `Blush`, `Chalk`, `Honey`, `Lilac`, `Coral`, `Orchid`) + **4 polices de code** (`IBM Plex Mono`, `Source Code Pro`, `Fira Code`, `JetBrains Mono`) et typographie embarquée hors ligne (`vendor/fonts/`).
- **Page d'accueil (`landing.html`)** : hub minimaliste recensant Java Academy et les prochains cours de la collection.
- **Persistance locale** : progression, code, thème et préférences sauvegardés dans `localStorage`.

---

## 🚀 Démarrage rapide

### Version Web (serveur local — zéro dépendance npm)

```bash
cd java-academy
node server.js          # ou : npm start
# ouvrir http://localhost:3333
```

- **Prérequis** : Node.js ≥ 18 et **JDK 17+** (`javac` et `java` dans le `PATH`).
- **Variables d'environnement** :
  - `PORT` (défaut : `3333`)
  - `HOST` (défaut : `127.0.0.1`, écoute locale uniquement)
- **Accès réseau local (LAN)** : `HOST=0.0.0.0 node server.js` affiche les URL locales détectées. *À réserver à un réseau de confiance, car `/api/run` exécute du code Java sur la machine hôte.*
- **Assistance LSP (optionnelle)** : `jdtls` est détecté automatiquement via `JDTLS_BIN`, le `PATH`, Mason (`~/.local/share/nvim/mason/bin/jdtls`), `~/.local/bin/jdtls`, `/usr/local/bin/jdtls` ou `/opt/jdtls/bin/jdtls`.

### Version Desktop native (Tauri v2 + Rust)

Un empaquetage natif léger (~5–10 Mo, sans Electron) est disponible dans [`desktop/`](desktop/README.md). Le backend Rust exécute directement `javac` / `java` via IPC Tauri.

```bash
cd desktop
npm install
npm run dev             # développement
npm run build:appimage  # Linux (.AppImage)
npm run build:exe       # Windows (.exe NSIS)
```

---

## ⚙️ Moteurs d'exécution

Le studio essaie les moteurs dans l'ordre défini dans **⚙︎ Paramètres d'exécution** :

| Ordre | Moteur | Description |
|---|---|---|
| 1 | **Serveur local** (`POST /api/run`) | Compilation `javac` + exécution `java` en dossier temporaire isolé, multi-fichiers et packages. Le plus rapide et le plus fiable. |
| 2 | **Judge0 CE** (`https://ce.judge0.com`) | API publique gratuite (JDK 17, `language_id: 91`), sans clé, nécessite Internet. |
| 3 | **Piston** (optionnel) | Permet de cibler une instance Piston auto-hébergée (ex. `http://localhost:2000/api/v2`). |
| 4 | **Hors ligne** | Affiche la **sortie de référence** si le code et l'entrée standard correspondent à l'exemple chargé. |

> **Sécurité du serveur local** : `/api/run` applique des garde-fous stricts (timeouts 15 s compilation / 8 s exécution, `-Xmx256m`, sortie plafonnée, 2 exécutions simultanées max, assainissement des chemins et blocage des fichiers sensibles). Ne l'exposez pas sur un réseau public.

---

## 📖 Programme du cours (10 modules · 73 sujets)

| # | Chapitre | Sujets couverts |
|---|---|---|
| 1 | **Fondamentaux de Java** | Histoire & comparaison C/C++ · JDK/JRE/JVM & WORA · Types & opérateurs · Conditions, boucles & `Scanner` · Tableaux 1D/2D · Méthodes & récursivité · Maven · TD 1 & examen |
| 2 | **Programmation orientée objet** | Classes, objets & constructeurs · Encapsulation · `static`, `final` · Héritage & `@Override` · Polymorphisme · Classes abstraites vs interfaces · Packages · TD 2 & examen |
| 3 | **API Java & programmation avancée** | Exceptions (`try/catch/finally`, `throw/throws`) · `Throwable` & exceptions personnalisées · `String`/`StringBuilder` · Collections (`List`, `Set`, `Map`) · Génériques · Dates & fichiers · Streams & lambdas · TD & examen |
| 4 | **Bases de données & SQL** | SGBD & modèle relationnel · DDL · Contraintes d'intégrité · DML (CRUD) · Jointures & schéma `DBFSTetouan` · Administration & sauvegardes · TD 3 & examen |
| 5 | **Manipulation BD avec JDBC** | Architecture & pilotes JDBC · `DriverManager` & `Connection` · `Statement` (CRUD) · `ResultSet` & mapping objet · `PreparedStatement` / `CallableStatement` · Métadonnées · TD 4 & examen |
| 6 | **Transactions & sécurité** | ACID · `setAutoCommit`, `commit`, `rollback` · `Savepoint` · Injection SQL · Défense `PreparedStatement` · Authentification, BCrypt & audit · Examen 2026 & synthèse |
| 7 | **Introduction aux IHM (GUI)** | Interfaces graphiques · Programmation événementielle · Modèle MVC · AWT vs Swing · JavaFX / SWT · Examen 2026 (application Store) |
| 8 | **Composants Swing** | `JFrame`, `JPanel`, `JMenu` & Look & Feel · Layout managers · Composants texte & boutons · Listeners · Listes & sélection · `JTable` CRUD · `JTable` + Excel / BD · TD 4 & examen |
| 9 | **Architecture MVC / DAO** | Principes MVC & DAO · Projet MVC strict · Patron DAO · Flux complet MVC/DAO · Couche service & transactions · Authentification & profils · TD 4 & Gestion Universitaire |
| 10 | **JavaFX** | Architecture JavaFX · `Application`, `Stage` & `Scene` · Layouts, widgets & événements · FXML, Scene Builder & CSS · Propriétés & bindings · `TableView`, `Task` & concurrence · TD 5 & examen |

---

## 🗂️ Structure du projet

```text
java-academy/
├── landing.html              # Page d'accueil (hub des cours)
├── index.html                # Application principale (Cours + Studio + Tuteur IA)
├── server.js                 # Serveur statique + /api/run + /api/health + pont LSP + proxy IA
├── projects.json             # Métadonnées des cours du hub
├── lsp/
│   ├── ws.js                 # Serveur WebSocket minimal (RFC 6455)
│   └── bridge.js             # Pont WebSocket ↔ stdio Eclipse JDT LS
├── css/
│   ├── styles.css            # Thèmes (20 palettes), layout, divulgation progressive, responsive
│   └── landing.css           # Styles de la page d'accueil
├── js/
│   ├── app.js                # Initialisation, thèmes, raccourcis, mobile, resizer
│   ├── state.js              # État global, localStorage, progression, mode révision
│   ├── course.js             # Navigation, leçons, exemples, cartes TD/Examen
│   ├── markdown.js           # Moteur Markdown maison + coloration Java
│   ├── diagram.js            # Moteur de rendu des schémas SVG interactifs
│   ├── editor.js             # Éditeur Monaco + repli textarea + fournisseurs LSP
│   ├── lsp-client.js         # Client LSP minimal (complétion, survol, diagnostics)
│   ├── playground.js         # Projets multi-fichiers, onglets, console & diagnostics
│   ├── execution.js          # Exécution locale / Judge0 CE / Piston / hors ligne
│   ├── ai-tutor.js           # Tuteur IA Groq, routage modèles & commande /visualize
│   ├── search.js             # Recherche globale et palette de commandes
│   ├── landing.js            # Interactions de la page d'accueil
│   └── icons.js              # Bibliothèque d'icônes SVG
├── data/
│   └── chapter1.js … chapter10.js  # 10 chapitres, 73 sujets, 73 exemples exécutables
├── desktop/                  # Application Desktop native (Tauri v2 + Rust)
├── vendor/fonts/             # Polices embarquées (NewBlack, Plus Jakarta Sans, 4 polices mono)
├── assets/                   # Captures d'écran (landing, dark, light, mobile)
└── scripts/
    ├── validate.js           # Compile et exécute les 73 exemples avec le JDK local
    ├── qa.js                 # Contrôle structurel du contenu et du Markdown
    ├── api-test.js           # Tests d'intégration de /api/run
    ├── chat-diagram-test.js  # Tests des schémas dynamiques du tuteur IA
    ├── landing-check.js      # Vérification responsive de landing.html
    └── uitest.js             # Tests UI de bout en bout (WebDriver)
```

---

## ✅ Tests & validation

```bash
npm run check         # Compile et exécute les 73 exemples Java (JDK local)
npm run qa            # Contrôle structurel des 10 chapitres, 73 sujets et Markdown
npm run test:api      # Tests d'intégration de l'API /api/run (sécurité, packages, stdin)
npm run test:diagram  # Tests du rendu des schémas dynamiques IA
npm run test:ui       # Suite E2E WebDriver (nécessite server.js démarré)
```

---

## ⌨️ Raccourcis clavier

| Raccourci | Action |
|---|---|
| `Ctrl + K` / `Cmd + K` | Ouvrir la palette de commandes |
| `/` | Rechercher dans tout le cours |
| `Ctrl + Entrée` / `Cmd + Entrée` | Exécuter le code Java |
| `Tab` / `Maj + Tab` | Indenter / désindenter |
| `Ctrl + Espace` / `Cmd + Espace` | Ouvrir les suggestions LSP |
| `F1` ou `Ctrl + Maj + Espace` | Afficher la documentation LSP (survol) |
| `Ctrl + B` | Afficher / masquer le programme (tiroir latéral) |
| `Ctrl + E` | Afficher / masquer l'explorateur de projet |
| `Échap` | Fermer modal, recherche, tiroir ou mode plein écran |
