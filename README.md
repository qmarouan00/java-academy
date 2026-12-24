# ☕ Java Academy

Application web interactive de préparation aux examens de Java (niveau universitaire) : **10 modules**, **73 sujets** détaillés en français, **73 exemples exécutables** et un **studio Java multi-fichiers** intégré.

Le contenu est aligné sur le cours **Java — Licence IIDL S5, FST Tétouan (Pr. Otman ABDOUN)** : Élément 1 (fondamentaux et POO), Élément 2 (base de données, JDBC, transactions et sécurité) et Élément 3 (IHM, Swing, MVC/DAO, JavaFX), avec les **TD 1 à 5** et les **sujets d'examen 2026** (normale et rattrapage).

![Java Academy — thème sombre](assets/preview-dark.png)

| Thème clair | Mobile (Playground) |
|---|---|
| ![Java Academy — thème clair](assets/preview-light.png) | ![Java Academy — mobile](assets/preview-mobile.png) |

## Lancer l'application

```bash
cd java-academy
node server.js          # ou : npm start
# puis ouvrir http://localhost:3333
```

- **Prérequis serveur local** : Node.js ≥ 18 et un **JDK 17+** (`javac` et `java` dans le `PATH`).
- Le serveur n'a **aucune dépendance npm** : `node server.js` suffit.
- Variables d'environnement : `PORT` (défaut `3333`), `HOST` (défaut `127.0.0.1`, écoute locale uniquement).
- Pour exposer l'application sur votre réseau local (téléphone, autre PC) : `HOST=0.0.0.0 node server.js`. Les URL LAN détectées s'affichent au démarrage (ex. `http://192.168.1.110:3333`). À réserver à un réseau de confiance : `/api/run` exécute du Java arbitraire sur la machine hôte.
- Si le port est déjà occupé (application déjà lancée), le serveur l'indique sans trace d'erreur : ouvrez l'instance existante ou lancez `PORT=3001 node server.js`.
- Les polices (`Plus Jakarta Sans`, `IBM Plex Mono`, `Source Code Pro`, `Fira Code`, `JetBrains Mono`) sont **embarquées localement** dans `vendor/fonts/` : l'interface reste nette et cohérente hors ligne.

> L'application est aussi servable par n'importe quel hébergement statique, mais sans le serveur local
> l'exécution dépend de Judge0 CE (voir ci-dessous).

## Fonctionnalités

### Apprentissage progressif
- **Divulgation progressive** : chaque sujet affiche d'abord **« L'essentiel »** ; le reste du cours est replié derrière **« Approfondir le sujet »** (contenu conservé dans le DOM pour la recherche).
- **Mode révision** (`Essentiel seul`) : replie d'un clic tous les approfondissements et blocs de code des exemples pour réviser rapidement avant l'examen.
- **Bandeau d'accueil** « Comment apprendre » (Lire l'essentiel → Tester l'exemple → Faire le TD/examen), discret, refermable et mémorisé.
- **Checkpoints TD & examen** : le dernier sujet de chaque chapitre (`-td-examen`) regroupe les exercices de TD et les sujets d'examen corrigés.
- **Cartes d'exemple compactes** : *Charger*, *Exécuter* et *Code* accessibles immédiatement ; le code se déplie à la demande.

### Interface
- **Écran scindé** : leçon Markdown à gauche (titres, tableaux, schémas ASCII, encadrés `:::exam`, `:::piege`, `:::astuce`…), studio à droite, séparateur redimensionnable avec barres d'outils adaptatives.
- **Barre latérale** : les 10 modules et leurs sujets, filtres de navigation, coche de fin de chapitre, anneau et barre de progression globale, plus une barre de progression de lecture.
- **Palette de commandes** (`Ctrl + K` / `Cmd + K`) et **recherche globale** (`/`) : accès rapide aux chapitres, sujets, thèmes, polices de code et actions ; recherche insensible à la casse et aux accents, extraits contextuels, ouverture automatique des sections repliées, navigation clavier (↑ ↓ Entrée Échap).
- **Thème sombre / clair**, **20 palettes** mémorisées (`Obsidian`, `Roast`, `Forest`, `Midnight`, `Dusk`, `Carbon`, `Solar`, `Wine`, `Lagoon`, `Ember`, `Daylight`, `Cahier`, `Sage`, `Mist`, `Blush`, `Chalk`, `Honey`, `Lilac`, `Coral`, `Orchid`) sélectionnables dans le popover compact du bouton apparence (3 pastilles par thème), le bouton soleil/lune basculant rapidement sombre/clair, **4 polices de code** (`IBM Plex Mono`, `Source Code Pro`, `Fira Code` avec ligatures, `JetBrains Mono`) avec réglage de taille, et interface **responsive** (sur mobile : onglets Cours / Playground en bas, tiroir latéral).
- **Progression et code sauvegardés** dans `localStorage` (`java-academy:state:v1`, `java-academy:onboarding-dismissed:v1`).

### Studio Java
- **Explorateur de projet pleine hauteur (workbench IDE)** : onglets `Main.java`, fichiers associés (ex. `DatabaseUtils.java`, classes de packages), classe principale sélectionnable, arborescence de projet, création/renommage/suppression inline de fichiers et dossiers, modèles de projet, import/export JSON, ouverture d'un dossier local.
- Éditeur **Monaco** (avec repli textarea synchronisé) : numéros de ligne, indentation Tab / Maj+Tab, auto-indentation, assistance **LSP Java réelle** (complétion, survol, diagnostics), `Ctrl + Entrée` pour exécuter, plein écran, indicateur de fichier modifié.
- Boutons **Exécuter** et **Réinitialiser** (restaure le code et l'entrée standard de l'exemple chargé).
- **Simulation de `Scanner`** : zone « Entrée standard » transmise à `System.in`.
- Console : sortie standard, erreur standard, erreurs/avertissements de compilation, durée, indices pédagogiques contextuels (NullPointerException, InputMismatchException, classe `public`…), badge **« Sortie conforme à l'attendu »** pour les exemples du cours.
- **Exemples exécutables** dans chaque sujet exécutables directement depuis la leçon.

### Assistance linguistique Java (LSP)

Le studio embarque un client **Language Server Protocol** minimal, sans greffon VS Code/Monaco spécifique ni complétion par mots-clés :

- **Pont WebSocket → stdio** (`/lsp/java`, `lsp/bridge.js` + `lsp/ws.js`) : lance **Eclipse JDT LS** (`jdtls`) par session, proxifie le JSON-RPC 2.0 avec tramage `Content-Length`, miroite le projet dans un dossier temporaire et arrête/redémarre le serveur de langage proprement à la déconnexion ou au crash.
- **Client** (`js/lsp-client.js`) : `initialize` → `initialized` → `didOpen` / `didChange` (synchronisation incrémentale), puis `textDocument/completion`, `textDocument/hover` et `textDocument/publishDiagnostics`.
- L'éditeur Monaco n'est utilisé que comme surface d'affichage via les API LSP standard (`registerCompletionItemProvider`, `registerHoverProvider`, `setModelMarkers`). Le repli textarea propose les mêmes fonctions (panneau de diagnostics cliquable, popup de complétion, popup de survol).
- **Prérequis** : `jdtls` détecté via `JDTLS_BIN`, le `PATH`, `~/.local/share/nvim/mason/bin/jdtls` (Mason), `~/.local/bin/jdtls`, `/usr/local/bin/jdtls` ou `/opt/jdtls/bin/jdtls`. Sans `jdtls`, le studio reste utilisable et l'indicateur **LSP** signale l'indisponibilité.
- L'état du serveur de langage apparaît dans la barre d'état (`LSP Java prêt`, démarrage, erreur) et dans `GET /api/health`.

## Moteurs d'exécution

Le playground essaie les moteurs dans l'ordre, selon le réglage ⚙︎ **Paramètres d'exécution** :

| Ordre | Moteur | Remarques |
|---|---|---|
| 1 | **Serveur local** `POST /api/run` | Compilation `javac` + exécution `java` dans un dossier temporaire isolé, multi-fichiers et packages, avec classe principale explicite. Le plus rapide et fiable. |
| 2 | **Judge0 CE** `https://ce.judge0.com` | API publique gratuite (Java JDK 17, `language_id: 91`), CORS autorisé, sans clé. Nécessite Internet. |
| 3 | **Piston** (optionnel) | L'API publique `emkc.org` est **restreinte aux IP whitelistées depuis le 15/02/2026**. Le champ URL permet de pointer vers une instance Piston auto-hébergée ou compatible (`http://localhost:2000/api/v2`). |
| 4 | **Hors ligne** | Aucune exécution : si le code et l'entrée standard correspondent exactement à l'exemple chargé, la **sortie de référence** est affichée ; sinon un message détaillé explique l'échec et propose des solutions. |

Le mode **Automatique** utilise le serveur local s'il répond (`GET /api/health`), sinon Judge0 CE, puis Piston si une URL non-`emkc.org` est configurée. Le bouton **Tester la connexion** vérifie le moteur sélectionné.

> Le service public Judge0 CE peut connaître des indisponibilités passagères (réponses HTTP 502). En mode Automatique avec le serveur local, l'exécution reste locale et instantanée ; sans serveur local, l'application bascule vers Piston si configuré, puis vers le mode hors ligne (sortie de référence).

### Sécurité du serveur local
`/api/run` exécute du code Java arbitraire sur la machine qui héberge le serveur, avec des garde-fous : temporisation (compilation 15 s, exécution 8 s), mémoire limitée (`-Xmx256m`), sortie plafonnée, 2 exécutions simultanées maximum, nombre de fichiers et tailles limités, chemins de fichiers assainis (pas de `..`, pas de chemins absolus), fichiers sensibles bloqués (`server.js`, `package.json`, `.git`, fichiers cachés). **Ne l'exposez pas sur un réseau non fiable** : par défaut il n'écoute que sur `127.0.0.1`. L'exposition LAN est un choix explicite (`HOST=0.0.0.0`) et les URL accessibles sont alors affichées au démarrage ; à n'utiliser que sur un réseau de confiance. Pour un déploiement public, passez le fournisseur sur `judge0` ou `offline`, ou hébergez Piston dans un environnement isolé.

## Contenu du cours

| # | Chapitre | Sujets |
|---|---|---|
| 1 | **Fondamentaux de Java** | Histoire, caractéristiques et comparaison C/C++ · JDK/JRE/JVM et WORA · Types, opérateurs et conversions · Conditions, switch, boucles et `Scanner` · Tableaux 1D/2D · Méthodes, surcharge et récursivité · Maven (`pom.xml`, cycle de vie) · TD 1 & examen |
| 2 | **Programmation orientée objet en Java** | Classes, objets et constructeurs · Encapsulation et modificateurs d'accès · `static`, `final` et constantes · Héritage et `@Override` · Polymorphisme et liaison dynamique · Classes abstraites vs interfaces · Packages et imports · TD 2 & examen |
| 3 | **API Java et programmation avancée** | Exceptions (`try/catch/finally`, `throw`, `throws`) · Hiérarchie `Throwable` et exceptions personnalisées · `String`/`StringBuilder` · Collections (`List`, `Set`, `Map`) · Génériques (`<T>`, wildcards) · Dates, fichiers et flux · Streams et lambdas · TD & examen |
| 4 | **Bases de données et SQL** | Serveur SGBD et modèle relationnel · DDL et création de tables · Intégrité et contraintes · DML (CRUD) · Jointures et schéma `DBFSTetouan` · Administration, scripts et sauvegardes · TD 3 & examen |
| 5 | **Manipulation de la base de données avec JDBC** | Architecture JDBC et pilotes · `DriverManager`, `Connection` et exceptions · `Statement` et CRUD · `ResultSet` et mapping objet · `PreparedStatement` / `CallableStatement` · `ResultSetMetaData` et `DatabaseMetaData` · TD 4 & examen |
| 6 | **Transactions et sécurité** | Transactions et ACID · `setAutoCommit`, `commit`, `rollback` · `Savepoint` et annulation partielle · Injection SQL · Défense par `PreparedStatement` · Authentification, hachage BCrypt et journal d'audit · Examen 2026 & synthèse |
| 7 | **Introduction aux IHM (GUI)** | Introduction aux interfaces graphiques · Programmation événementielle · Modèle MVC · AWT vs Swing · Comparaison JavaFX / SWT · Examen 2026 (application Store) |
| 8 | **Composants Swing** | Conteneurs `JFrame`, `JPanel`, `JMenu` et Look & Feel · Layout managers · Composants texte, boutons et labels · Événements et listeners · Listes, tables et composants de sélection · `JTable` et CRUD · `JTable` avec Excel et base de données · TD 4 & examen |
| 9 | **Architecture MVC/DAO** | Pourquoi MVC et DAO · Projet MVC strict · Patron DAO · Flux d'une opération MVC/DAO · Couche service et transactions · Authentification, profils et sécurité · TD 4 & synthèse Gestion Universitaire |
| 10 | **JavaFX** | Présentation et architecture JavaFX · `Application`, `Stage` et `Scene` · Layouts, widgets et événements · FXML, Scene Builder et CSS · Propriétés et bindings · `TableView`, `Task` et concurrence · TD 5, examen & comparaison |

### À propos du contenu
- Chaque sujet commence par **« L'essentiel »** ; les approfondissements, syntaxes complètes, pièges et corrigés sont regroupés derrière « Approfondir le sujet ».
- Les derniers sujets (`chN-td-examen`) regroupent les exercices des **TD 1 à 5** (Prix Brut, Calculateur, Gestion des notes, `DBFSTetouan`, `DBConnection`, `GestionEtudiant`/`GestionProfesseur`/`GestionDepartement`, transactions, StoreDB, GestionUniversitaire MVC/DAO…) et les **examens 2026** (normale et rattrapage).
- Les exemples **exécutables** n'utilisent que le JDK standard et sont **déterministes**. Le code SQL, JDBC/MySQL, Swing, JavaFX ou FXML réel est présenté dans des blocs non exécutables ; les exemples exécutables correspondants sont des **simulations en Java pur** (moteurs SQL/JDBC/transactions en mémoire, événements, propriétés observables, vues et DAO simulés…) pédagogiquement fidèles.

## Structure du projet

```
java-academy/
├── index.html            # Coquille de l'application
├── server.js             # Serveur statique + /api/run multi-fichiers + /api/health + pont LSP (zéro dépendance)
├── package.json
├── lsp/
│   ├── ws.js             # WebSocket serveur minimal (RFC 6455)
│   └── bridge.js         # Pont WebSocket ↔ stdio jdtls (JSON-RPC, tramage, cycle de vie)
├── css/styles.css        # Thèmes, palettes, layout, divulgation progressive, responsive
├── vendor/fonts/         # Polices woff2 embarquées (Plus Jakarta Sans, IBM Plex Mono, Source Code Pro, Fira Code, JetBrains Mono)
├── js/
│   ├── markdown.js       # Moteur Markdown maison + coloration Java
│   ├── state.js          # État, cours normalisé, localStorage, progression, mode révision
│   ├── icons.js          # Bibliothèque d'icônes SVG
│   ├── lsp-client.js     # Client LSP minimal (WebSocket → jdtls, complétion, survol, diagnostics)
│   ├── editor.js         # Éditeur Monaco + repli textarea, fournisseurs LSP et widgets
│   ├── course.js         # Sidebar, leçons, exemples, divulgation progressive, navigation
│   ├── search.js         # Recherche globale
│   ├── playground.js     # Projet multi-fichiers, onglets, console, rendu des résultats
│   ├── execution.js      # Fusion des sources, local/Judge0/Piston/hors ligne
│   └── app.js            # Démarrage, thème, raccourcis, mobile, resizer
├── data/
│   └── chapter1.js … chapter10.js   # Contenu aligné sur le cours (73 sujets, 73 exemples)
├── assets/
│   └── preview-dark.png, preview-light.png, preview-mobile.png
└── scripts/
    ├── validate.js       # Compilation + exécution de tous les exemples (javac/java)
    ├── qa.js             # Contrôle structurel du contenu, du Markdown et de la coquille HTML
    ├── api-test.js       # Tests d'intégration de l'API /api/run (multi-fichiers, sécurité, limites)
    └── uitest.js         # Test de bout en bout (WebDriver brut : geckodriver + Firefox headless)
```

## Vérifier le contenu

Le script de validation compile et exécute chaque exemple exécutable avec le JDK local et compare la sortie à la sortie attendue :

```bash
node scripts/validate.js             # tous les chapitres (73 exemples)
node scripts/validate.js chapter4.js # un chapitre
```

Contrôle structurel (10 chapitres, 73 sujets, ids uniques, blocs Markdown et encadrés équilibrés, exemples complets, fichiers référencés par `index.html`) :

```bash
node scripts/qa.js
```

Tests d'intégration de l'API d'exécution locale (démarre le serveur sur un port de test, vérifie packages, `mainClass`, fichiers multiples, stdin, chemins assainis et limites) :

```bash
npm run test:api      # ou : node scripts/api-test.js
```

Test de bout en bout de l'interface (nécessite Firefox, `geckodriver` et le serveur local démarré) :

```bash
node server.js                       # dans un terminal : http://127.0.0.1:3333
node scripts/uitest.js               # suite complète + captures dans assets/
```

Le script vérifie d'abord que l'application et WebDriver répondent. Si `geckodriver` n'écoute pas déjà sur le port 4444, il le démarre automatiquement s'il le trouve dans le `PATH`, dans `~/.local/bin` ou via `GECKODRIVER=/chemin/vers/geckodriver` (sinon il indique comment l'installer), puis arrête le processus qu'il a lancé à la fin. Les variables `JA_URL` et `WD_URL` permettent de cibler une autre URL d'application ou de WebDriver.

Le test UI couvre le rendu du cours, les onglets, l'exécution locale (multi-fichiers, `Scanner`, erreurs de compilation/exécution), les exemples depuis la leçon, la progression et sa persistance, la recherche accent-insensible et la navigation clavier, les paramètres et les modes hors ligne / Judge0 CE, les thèmes, le responsive mobile et la régénération des captures.

## Raccourcis clavier

| Raccourci | Action |
|---|---|
| `Ctrl + K` (ou `Cmd + K`) | Ouvrir la palette de commandes |
| `/` | Focus sur la recherche globale |
| `Ctrl + Entrée` (ou `Cmd + Entrée`) | Exécuter le code |
| `Tab` / `Maj + Tab` | Indenter / désindenter |
| `Ctrl + Espace` (ou `Cmd + Espace`) | Ouvrir les suggestions LSP |
| `F1` ou `Ctrl + Maj + Espace` | Afficher la documentation LSP (survol) |
| `Ctrl + B` | Afficher / masquer le programme |
| `Ctrl + E` | Afficher / masquer l'explorateur de projet |
| `Échap` | Fermer modal, recherche, tiroir ou éditeur agrandi |
