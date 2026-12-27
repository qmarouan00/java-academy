<div align="center">

![Learn Academy](assets/og-github.png)

# Learn Academy

Cours interactifs, studio de code et labs SQL conçus pour réviser et pratiquer en conditions réelles — **FST Tétouan · Licence IIDL**.

[Ouvrir la plateforme](https://soufianeech.github.io/learn-academy/) · [Java Academy](https://soufianeech.github.io/learn-academy/java.html) · [Bases de Données](https://soufianeech.github.io/learn-academy/base-de-donnees.html) · [App Desktop](desktop/README.md)

</div>

---

Learn Academy est né d'un besoin simple : arrêter de réviser des PDF statiques la veille des examens. Chaque cours combine l'essentiel à retenir, des schémas lisibles, des TD et sujets d'examen corrigés, et un environnement où l'on peut exécuter du code Java ou des requêtes SQL directement à côté de la leçon.

Le projet fonctionne entièrement dans le navigateur (sans inscription), en local avec Node.js et votre JDK, ou en application desktop légère (Tauri v2).

## Cours disponibles

| Cours | Contenu | Statut |
|---|---|---|
| **Java Academy** (`java.html`) | 10 modules, 73 sujets et exemples exécutables, Studio multi-fichiers avec LSP (`jdtls`), JDBC, Swing, JavaFX, TD 1–5 & Examens 2026 | Actif |
| **Bases de Données Avancées** (`base-de-donnees.html`) | 6 chapitres S5, modélisation ER, SQL avancé, transactions, NoSQL MongoDB, 3 TD, 7 TP & Lab SQL intégré | Actif |
| **Recherche Opérationnelle** | Optimisation linéaire, graphes et algorithmes | Bientôt |
| **Rust** | Programmation système, ownership et concurrence | Bientôt |

## En pratique

- **Lire vite, approfondir quand il faut.** Chaque notion commence par l'essentiel ; les détails, syntaxes et pièges d'examen restent repliés jusqu'au clic, avec un mode révision qui condense tout le chapitre.
- **Coder à côté du cours.** Le studio Java gère plusieurs fichiers, les packages, `Scanner` (`System.in`), l'autocomplétion et les diagnostics via Eclipse JDT LS (`jdtls`), ainsi qu'un repli distant (Judge0) ou hors ligne. Le cours BDD embarque son propre Lab SQL dans le navigateur.
- **Comprendre visuellement.** Les diagrammes du cours sont en SVG vectoriel et s'adaptent aux thèmes clairs et sombres. Le tuteur IA intégré répond en contexte sur un extrait ou une erreur console, et peut générer des schémas à la demande (`/visualize`).
- **Travailler confortablement.** Vue cours, studio ou écran scindé, recherche globale (`/`), palette de commandes (`Ctrl + K`), 20 thèmes, 4 polices monospace et sauvegarde locale automatique dans `localStorage`.

## Aperçu

![Espace de travail — thème sombre](assets/preview-dark.png)

| Thème clair | Mobile |
|---|---|
| ![Thème clair](assets/preview-light.png) | ![Vue mobile](assets/preview-mobile.png) |

## Lancer en local

Prérequis : **Node.js 18+** (et **JDK 17+** si vous voulez compiler et exécuter Java localement ; aucune dépendance npm n'est requise pour le serveur).

```bash
git clone https://github.com/SoufianeEch/learn-academy.git
cd learn-academy
node server.js
# Ouvrir http://localhost:3333
```

Pour générer le bundle statique prêt à déployer (GitHub Pages / Cloudflare Pages) et lancer la vérification structurelle :

```bash
npm run build:check
```

Pour la version desktop native (~9 Mo, Tauri v2 + Rust), voir [`desktop/README.md`](desktop/README.md) :

```bash
cd desktop
npm install
npm run dev
```

## Structure

```text
learn-academy/
├── index.html              # Accueil et index des cours
├── java.html               # Cours Java + Studio IDE/LSP + Tuteur IA
├── base-de-donnees.html    # Cours Bases de Données Avancées + Lab SQL
├── reviews.html            # Page d'avis étudiants
├── projects.json           # Catalogue des cours
├── server.js               # Serveur local (exécution Java, pont LSP, proxy IA)
├── functions/              # Fonctions Cloudflare Pages (API avis / IA / santé)
├── css/ · js/ · data/      # Styles, logique front et contenu des chapitres
├── assets/ · vendor/       # Visuels, icônes, polices embarquées hors ligne
├── desktop/                # App Desktop native (Tauri v2)
└── scripts/                # Build statique (dist/), validation JDK et tests QA
```

## Validation & raccourcis

```bash
npm run check         # Compile et exécute les 73 exemples Java avec le JDK local
npm run qa            # Vérifie la structure des chapitres et du Markdown
npm run test:api      # Tests d'intégration de /api/run
```

Raccourcis principaux : `Ctrl + K` (palette de commandes), `/` (recherche), `Ctrl + Entrée` (exécuter), `Ctrl + Espace` (autocomplétion LSP), `Ctrl + B` (sommaire), `Ctrl + E` (fichiers).

## Licence

MIT — voir [`LICENSE`](LICENSE).
