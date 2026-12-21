# ☕ Java Academy

Application web interactive de préparation aux examens de Java (niveau universitaire) : **10 modules**, **68 sujets** détaillés en français, **70 exemples exécutables** et un **playground Java** exécutable intégré.

![Java Academy — thème sombre](assets/preview-dark.png)

| Thème clair | Mobile (Playground) |
|---|---|
| ![Java Academy — thème clair](assets/preview-light.png) | ![Java Academy — mobile](assets/preview-mobile.png) |

## Lancer l'application

```bash
cd java-academy
node server.js          # ou : npm start
# puis ouvrir http://localhost:3000
```

- **Prérequis serveur local** : Node.js ≥ 18 et un **JDK 17+** (`javac` et `java` dans le `PATH`).
- Le serveur n'a **aucune dépendance npm** : `node server.js` suffit.
- Variables d'environnement : `PORT` (défaut `3000`), `HOST` (défaut `127.0.0.1`).
- Si le port est déjà occupé (application déjà lancée), le serveur l'indique sans trace d'erreur : ouvrez l'instance existante ou lancez `PORT=3001 node server.js`.

> L'application est aussi servable par n'importe quel hébergement statique, mais sans le serveur local
> l'exécution dépend de Judge0 CE (voir ci-dessous).

## Fonctionnalités

### Interface
- **Écran scindé** : leçon Markdown à gauche (titres, tableaux, schémas ASCII, encadrés `:::exam`, `:::piege`, `:::astuce`…), playground à droite, séparateur redimensionnable.
- **Barre latérale** : les 10 modules et leurs sujets, coche de fin de chapitre, anneau et barre de progression globale.
- **Recherche globale** (`/`) : insensible à la casse et aux accents, extraits contextuels, navigation clavier (↑ ↓ Entrée Échap).
- **Thème sombre / clair** mémorisé, interface **responsive** (sur mobile : onglets Cours / Playground en bas, tiroir latéral).
- **Progression et code sauvegardés** dans `localStorage` (`java-academy:state:v1`).

### Playground Java
- Onglets de fichiers : **`Main.java`**, fichiers associés (ex. **`DatabaseUtils.java`**) et **`Console Output`**.
- Éditeur avec numéros de ligne, indentation Tab / Maj+Tab, auto-indentation, `Ctrl + Entrée` pour exécuter, mode plein écran, indicateur de fichier modifié.
- Boutons **Exécuter** et **Réinitialiser** (restaure le code et l'entrée standard de l'exemple chargé).
- **Simulation de `Scanner`** : zone « Entrée standard » transmise à `System.in`.
- Console : sortie standard, erreur standard, erreurs/avertissements de compilation, durée, indices pédagogiques contextuels (NullPointerException, InputMismatchException, classe `public`…), badge **« Sortie conforme à l'attendu »** pour les exemples du cours.
- **Exemples exécutables** dans chaque sujet : bouton *Ouvrir dans le playground* ou *Exécuter* directement depuis la leçon.
- **Multi-fichiers** : les fichiers sont fusionnés en une unité de compilation (imports regroupés, `package` retiré, classes secondaires rendues package-private).

## Moteurs d'exécution

Le playground essaie les moteurs dans l'ordre, selon le réglage ⚙︎ **Paramètres d'exécution** :

| Ordre | Moteur | Remarques |
|---|---|---|
| 1 | **Serveur local** `POST /api/run` | Compilation `javac` + exécution `java` dans un dossier temporaire isolé. Le plus rapide et fiable. |
| 2 | **Judge0 CE** `https://ce.judge0.com` | API publique gratuite (Java JDK 17, `language_id: 91`), CORS autorisé, sans clé. Nécessite Internet. |
| 3 | **Piston** (optionnel) | L'API publique `emkc.org` est **restreinte aux IP whitelistées depuis le 15/02/2026**. Le champ URL permet de pointer vers une instance Piston auto-hébergée ou compatible (`http://localhost:2000/api/v2`). |
| 4 | **Hors ligne** | Aucune exécution : si le code et l'entrée standard correspondent exactement à l'exemple chargé, la **sortie de référence** est affichée ; sinon un message détaillé explique l'échec et propose des solutions. |

Le mode **Automatique** utilise le serveur local s'il répond (`GET /api/health`), sinon Judge0 CE, puis Piston si une URL non-`emkc.org` est configurée. Le bouton **Tester la connexion** vérifie le moteur sélectionné.

> Le service public Judge0 CE peut connaître des indisponibilités passagères (réponses HTTP 502). En mode Automatique avec le serveur local, l'exécution reste locale et instantanée ; sans serveur local, l'application bascule vers Piston si configuré, puis vers le mode hors ligne (sortie de référence).

### Sécurité du serveur local
`/api/run` exécute du code Java arbitraire sur la machine qui héberge le serveur, avec des garde-fous : tem­porisation (compilation 15 s, exécution 8 s), mémoire limitée (`-Xmx256m`), sortie plafonnée, 2 exécutions simultanées maximum, fichiers bloqués (`server.js`, `package.json`, `.git`, fichiers cachés). **Ne l'exposez pas sur un réseau non fiable** : par défaut il n'écoute que sur `127.0.0.1`. Pour un déploiement public, passez le fournisseur sur `judge0` ou `offline`, ou hébergez Piston dans un environnement isolé.

## Contenu du cours

| # | Chapitre | Sujets |
|---|---|---|
| 1 | **Fondamentaux de Java** | Histoire & WORA · JDK/JRE/JVM · Java vs C/C++ · Types primitifs vs références · Opérateurs · Structures de contrôle · `Scanner` · Tableaux 1D/2D · Méthodes & surcharge · Maven (`pom.xml`, cycle de vie) |
| 2 | **Programmation Orientée Objet (POO) en Java** | Concepts POO · Classes & objets · Constructeurs & `this(...)` · Modificateurs d'accès · `static` vs instance · `final` · Héritage & `@Override` · Polymorphisme & liaison dynamique · Classes abstraites vs interfaces (Java 8+) · Packages & imports |
| 3 | **API Java et Programmation Avancée** | Exceptions (`try/catch/finally`, `throw`, `throws`) · Hiérarchie `Throwable` (checked/unchecked) · Exceptions personnalisées · `String` vs `StringBuilder` · Collections (`List`, `Set`, `Map`) · Génériques |
| 4 | **Collections, Génériques et Streams** | Génériques avancés & wildcards · List/Set/Queue · Map en profondeur · `Comparable`/`Comparator` · Lambdas & interfaces fonctionnelles · Stream API & `Optional` |
| 5 | **Entrées/Sorties, Fichiers et Sérialisation** | Flux octets vs caractères · `Path`/`Files` (NIO.2) · Lecture/écriture de texte · `try-with-resources` · Sérialisation (`Serializable`, `transient`) · Formatage & JSON |
| 6 | **Programmation Concurrente et Threads** | `Thread`/`Runnable` · Cycle de vie (`sleep`, `join`, `interrupt`) · `synchronized`/`volatile`/`Lock` · `wait`/`notify` & `BlockingQueue` · `ExecutorService`/`Future`/`CompletableFuture` · Classes concurrentes & deadlock |
| 7 | **Accès aux Bases de Données avec JDBC** | Architecture JDBC & pilotes · `DriverManager`/`Connection`/`Statement`/`ResultSet` · `PreparedStatement` & injection SQL · CRUD · Transactions & ACID · DAO & pool HikariCP |
| 8 | **Interfaces Graphiques avec JavaFX** | Cycle de vie `Application` · Composants, layouts & FXML · Événements & binding · MVC & `TableView` · CSS · `Task`/`Service` & `Platform.runLater` |
| 9 | **Tests Unitaires et Qualité Logicielle** | Pyramide des tests & TDD · JUnit 5 & assertions · Cycle de vie & tests paramétrés · Exceptions & timeouts · Mockito · Couverture (JaCoCo) & qualité |
| 10 | **Design Patterns et Architecture d'Entreprise** | SOLID & couplage/cohésion · Patrons de création · Patrons de structure · Patrons de comportement · Architecture en couches, MVC, Service, Repository & DI · Spring Boot & IoC |

### À propos du contenu
- Les **chapitres 1 à 3** suivent strictement le programme fourni (intitulés et sous-sujets imposés).
- L'énoncé initial étant tronqué à la fin de la liste des sous-sujets du chapitre 3 (« Generics (` »), **les chapitres 4 à 10 ont été conçus et rédigés de manière autonome** dans la continuité logique d'un cursus Java universitaire (voir tableau ci-dessus).
- Les exemples **exécutables** n'utilisent que le JDK standard. Les exemples JDBC, JavaFX, JUnit, Mockito et Spring réels sont présentés dans des blocs de code non exécutables ; les exemples exécutables correspondants sont des **simulations en Java pur** (DAO en mémoire, propriétés observables, harnais de test, mini-conteneur DI…) pédagogiquement fidèles.

## Structure du projet

```
java-academy/
├── index.html            # Coquille de l'application
├── server.js             # Serveur statique + /api/run + /api/health (zéro dépendance)
├── package.json
├── css/styles.css        # Thèmes sombre/clair, layout, responsive
├── js/
│   ├── markdown.js       # Moteur Markdown maison + coloration Java
│   ├── state.js          # État, cours normalisé, localStorage, progression
│   ├── course.js         # Sidebar, leçons, exemples, navigation
│   ├── search.js         # Recherche globale
│   ├── playground.js     # Onglets, éditeur, console, rendu des résultats
│   ├── execution.js      # Fusion des sources, local/Judge0/Piston/hors ligne
│   └── app.js            # Démarrage, thème, raccourcis, mobile, resizer
├── data/
│   ├── chapter1.js … chapter3.js    # Contenu conforme à l'énoncé
│   └── chapter4.js … chapter10.js   # Contenu complémentaire
├── assets/
│   └── preview-dark.png, preview-light.png, preview-mobile.png
└── scripts/
    ├── validate.js       # Compilation + exécution de tous les exemples (javac/java)
    ├── qa.js             # Contrôle structurel du contenu, du Markdown et de la coquille HTML
    └── uitest.js         # Test de bout en bout (WebDriver brut : geckodriver + Firefox headless)
```

## Vérifier le contenu

Le script de validation compile et exécute chaque exemple exécutable avec le JDK local et compare la sortie à la sortie attendue :

```bash
node scripts/validate.js             # tous les chapitres (70 exemples)
node scripts/validate.js chapter4.js # un chapitre
```

Contrôle structurel (10 chapitres, 68 sujets, ids uniques, blocs Markdown et encadrés équilibrés, exemples complets, fichiers référencés par `index.html`) :

```bash
node scripts/qa.js
```

Test de bout en bout de l'interface (nécessite Firefox, `geckodriver` et le serveur local démarré) :

```bash
node server.js                       # dans un terminal : http://127.0.0.1:3000
node scripts/uitest.js               # 30 vérifications + captures dans assets/
```

Le script vérifie d'abord que l'application et WebDriver répondent. Si `geckodriver` n'écoute pas déjà sur le port 4444, il le démarre automatiquement s'il le trouve dans le `PATH`, dans `~/.local/bin` ou via `GECKODRIVER=/chemin/vers/geckodriver` (sinon il indique comment l'installer), puis arrête le processus qu'il a lancé à la fin. Les variables `JA_URL` et `WD_URL` permettent de cibler une autre URL d'application ou de WebDriver.

Le test UI couvre le rendu du cours, les onglets, l'exécution locale (multi-fichiers, `Scanner`, erreurs de compilation/exécution), les exemples depuis la leçon, la progression et sa persistance, la recherche accent-insensible et la navigation clavier, les paramètres et les modes hors ligne / Judge0 CE, les thèmes, le responsive mobile et la régénération des captures.

## Raccourcis clavier

| Raccourci | Action |
|---|---|
| `/` | Focus sur la recherche globale |
| `Ctrl + Entrée` (ou `Cmd + Entrée`) | Exécuter le code |
| `Tab` / `Maj + Tab` | Indenter / désindenter |
| `Échap` | Fermer modal, recherche, tiroir ou éditeur agrandi |
