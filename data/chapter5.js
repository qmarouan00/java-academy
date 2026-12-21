window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch5',
  number: 5,
  title: 'Entrées/Sorties, Fichiers et Sérialisation',
  duration: '3 h 30',
  description: 'Lire et écrire des octets et des caractères, manipuler fichiers et chemins avec NIO.2, utiliser try-with-resources, sérialiser des objets et produire des sorties formatées ou JSON.',
  topics: [
    {
      id: 'ch5-flux',
      title: 'Flux d’octets et flux de caractères : InputStream/OutputStream vs Reader/Writer',
      content: `## Deux familles de flux

Un **flux d’octets** manipule des \`byte\` : il ignore le sens du contenu. Un **flux de caractères** manipule des \`char\` et s’appuie sur un **charset** pour convertir octets ↔ caractères (UTF-8, ISO-8859-1…).

\`\`\`diagram
InputStream / OutputStream (octets)
 ├── FileInputStream / FileOutputStream
 ├── ByteArrayInputStream / ByteArrayOutputStream
 ├── BufferedInputStream / BufferedOutputStream
 ├── DataInputStream / DataOutputStream
 └── ObjectInputStream / ObjectOutputStream

Reader / Writer (caractères)
 ├── FileReader / FileWriter          (encodage par défaut !)
 ├── InputStreamReader / OutputStreamWriter  (pont + charset)
 ├── BufferedReader / BufferedWriter  (tampon, readLine/newLine)
 └── PrintWriter                      (print/printf)
\`\`\`

## Toujours spécifier l’encodage

\`FileReader\` et \`FileWriter\` utilisent l’**encodage par défaut** de la plateforme : un fichier écrit en UTF-8 puis relu avec un défaut différent produit des caractères corrompus (*mojibake*). Depuis Java 18, le défaut est UTF-8 (JEP 400), mais un programme sérieux reste **explicite** :

\`\`\`java
Reader r = new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8);
Writer w = new OutputStreamWriter(new FileOutputStream(f), StandardCharsets.UTF_8);

// Plus simple avec NIO.2 :
BufferedReader br = Files.newBufferedReader(path, StandardCharsets.UTF_8);
\`\`\`

## Bufferiser pour la performance

Chaque appel à \`read()\` sur un \`FileInputStream\` peut déclencher un appel système. \`BufferedInputStream\`/\`BufferedOutputStream\` (et \`BufferedReader\`/\`BufferedWriter\`) lisent par blocs (8 Ko par défaut) : le gain est souvent d’un ordre de grandeur.

| Classe | Rôle |
|---|---|
| \`FileInputStream\` / \`FileOutputStream\` | octets bruts d’un fichier |
| \`BufferedInputStream\` / \`BufferedOutputStream\` | tampon d’octets |
| \`DataInputStream\` / \`DataOutputStream\` | primitives typées (\`int\`, \`double\`, \`UTF\`) |
| \`ObjectInputStream\` / \`ObjectOutputStream\` | objets sérialisés |
| \`FileReader\` / \`FileWriter\` | caractères, encodage par défaut (à éviter) |
| \`InputStreamReader\` / \`OutputStreamWriter\` | pont octets → caractères avec charset explicite |
| \`BufferedReader\` / \`BufferedWriter\` | tampon de caractères, \`readLine\`/\`newLine\` |
| \`PrintWriter\` | \`print\`/\`printf\` pratiques |

## DataInputStream / DataOutputStream

Ils écrivent les primitives dans un format **binaire portable** (big-endian) : \`writeInt\`, \`writeDouble\`, \`writeUTF\`, \`writeBoolean\`. La lecture doit suivre **exactement le même ordre** et les mêmes types, sinon les données sont incohérentes. Une \`EOFException\` signale une lecture au-delà de la fin.

## Octets ou caractères ?

- **Octets** : images (PNG, JPEG), PDF, ZIP, audio, vidéo, fichiers \`.class\`, protocoles binaires.
- **Caractères** : CSV, JSON, XML, fichiers de configuration, journaux, code source.

Ne convertissez jamais un binaire en \`String\` pour le copier : vous risquez de perdre des octets. Utilisez \`InputStream.transferTo(OutputStream)\` (Java 9+) ou une boucle avec un tableau d’octets.

:::exam À retenir
- \`InputStream\`/\`OutputStream\` = octets ; \`Reader\`/\`Writer\` = caractères.
- \`FileReader\`/\`FileWriter\` utilisent l’encodage **par défaut** : préférez un charset explicite.
- \`read()\` renvoie un \`int\` entre 0 et 255, ou **-1** en fin de flux.
- Un \`Buffered*\` réduit les appels système ; pensez à \`flush()\` avant de fermer si nécessaire.
- Fermez toujours les flux avec **try-with-resources**.
:::

:::piege read() et cast en byte
\`int n = in.read();\` renvoie -1 à la fin : ne le castez pas en \`byte\` avant de tester, sinon -1 devient 255 et la boucle ne s’arrête jamais. Testez \`while ((n = in.read()) != -1)\` puis utilisez \`(byte) n\`.
:::`,
      examples: [
        {
          id: 'ch5-flux-demo',
          title: 'Écrire et relire des octets puis du texte UTF-8 dans un dossier temporaire',
          code: `import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Comparator;
import java.util.stream.Stream;

public class Main {
    public static void main(String[] args) throws IOException {
        Path dossier = Files.createTempDirectory("demo-flux-");
        try {
            Path binaire = dossier.resolve("donnees.bin");
            byte[] octets = {10, 20, 30, 40, 50};
            try (BufferedOutputStream out = new BufferedOutputStream(
                    new FileOutputStream(binaire.toFile()))) {
                out.write(octets);
            }

            byte[] relus;
            try (BufferedInputStream in = new BufferedInputStream(
                    new FileInputStream(binaire.toFile()))) {
                relus = in.readAllBytes();
            }
            System.out.println("Octets écrits : " + octets.length);
            System.out.println("Octets relus : " + relus.length);
            System.out.println("Contenu identique : " + Arrays.equals(octets, relus));
            System.out.println("Taille du fichier binaire : " + Files.size(binaire));

            Path texte = dossier.resolve("message.txt");
            try (BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(
                    new FileOutputStream(texte.toFile()), StandardCharsets.UTF_8))) {
                writer.write("Bonjour");
                writer.newLine();
                writer.write("Génériques et accents : éàü");
                writer.newLine();
            }

            int numero = 0;
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    new FileInputStream(texte.toFile()), StandardCharsets.UTF_8))) {
                String ligne;
                while ((ligne = reader.readLine()) != null) {
                    numero++;
                    System.out.println("Ligne " + numero + " (" + ligne.length() + " car.) : " + ligne);
                }
            }
            System.out.println("Lignes lues : " + numero);

            try (Stream<Path> fichiers = Files.list(dossier)) {
                fichiers.sorted(Comparator.comparing(p -> p.getFileName().toString()))
                        .forEach(p -> System.out.println("Fichier : " + p.getFileName()));
            }
        } finally {
            try (Stream<Path> fichiers = Files.walk(dossier)) {
                fichiers.sorted(Comparator.reverseOrder()).forEach(p -> {
                    try {
                        Files.deleteIfExists(p);
                    } catch (IOException e) {
                        throw new RuntimeException(e);
                    }
                });
            }
        }
        System.out.println("Dossier supprimé : " + !Files.exists(dossier));
    }
}
`,
          expected: `Octets écrits : 5
Octets relus : 5
Contenu identique : true
Taille du fichier binaire : 5
Ligne 1 (7 car.) : Bonjour
Ligne 2 (27 car.) : Génériques et accents : éàü
Lignes lues : 2
Fichier : donnees.bin
Fichier : message.txt
Dossier supprimé : true
`,
          note: 'Les octets passent par `FileOutputStream` + `BufferedOutputStream`, le texte par un `OutputStreamWriter` en **UTF-8 explicite**. `readAllBytes()` (Java 9+) lit tout le flux, `readLine()` renvoie `null` en fin de fichier. Le dossier temporaire est supprimé dans `finally`.'
        }
      ]
    },
    {
      id: 'ch5-nio',
      title: 'Fichiers et chemins avec NIO.2 : Path et Files',
      content: `## File historique vs Path moderne

\`java.io.File\` (Java 1.0) mélange chemins et opérations, renvoie des \`boolean\` sans détail d’erreur et gère mal les liens symboliques. **NIO.2** (Java 7+) sépare le **chemin** (\`Path\`) des **opérations** (\`Files\`), lève des exceptions précises et offre des streams.

| Aspect | \`java.io.File\` | \`java.nio.file.Path\` + \`Files\` |
|---|---|---|
| Chemin | objet \`File\` | objet \`Path\` immuable |
| Test d’existence | \`exists()\` | \`Files.exists(p)\` |
| Création de dossiers | \`mkdir\`/\`mkdirs\` | \`Files.createDirectory\`/\`createDirectories\` |
| Lecture texte | flux manuels | \`Files.readString\`, \`readAllLines\` |
| Erreurs | booléens | \`IOException\` explicite |
| Parcours | \`listFiles\` | \`Files.list\`, \`Files.walk\` (streams) |
| Liens symboliques | limité | options \`LinkOption\` |

## Construire et manipuler un chemin

\`\`\`java
Path p = Path.of("data", "notes.txt");     // Java 11+ (Paths.get en Java 7)
Path abs = p.toAbsolutePath();             // dépend du répertoire courant
Path propre = Path.of("a/../b/./c").normalize();   // b/c
Path enfant = dossier.resolve("fichier.txt");      // concaténation
Path relatif = racine.relativize(fichier);         // chemin relatif à racine
p.getFileName(); p.getParent(); p.getNameCount(); p.getRoot();
\`\`\`

Un chemin **relatif** est interprété depuis le **répertoire de travail** (\`System.getProperty("user.dir")\`). \`normalize()\` supprime les \`.\` et \`..\` sans toucher au disque ; \`toRealPath()\` résout en plus les liens symboliques et vérifie l’existence.

## Les opérations de Files

| Méthode | Effet |
|---|---|
| \`exists\`, \`notExists\` | test d’existence |
| \`isDirectory\`, \`isRegularFile\` | type d’entrée |
| \`createFile\`, \`createDirectory\`, \`createDirectories\` | création (le dernier crée les parents) |
| \`writeString\`, \`readString\` | texte complet en une fois |
| \`readAllLines\` | liste de lignes |
| \`copy\`, \`move\` | copie / déplacement |
| \`delete\`, \`deleteIfExists\` | suppression |
| \`size\` | taille en octets |
| \`list\`, \`walk\` | parcours (stream à fermer) |
| \`lines\` | stream de lignes (à fermer) |

\`Files.list\` ne parcourt que le **premier niveau** ; \`Files.walk\` descend récursivement. Les deux renvoient un \`Stream<Path>\` qui doit être fermé (try-with-resources), car il garde un descripteur de répertoire ouvert.

## Portabilité

- Utilisez \`Path.of("a", "b")\` ou \`resolve\` plutôt que des \`"/"\` codés en dur.
- Le séparateur dépend de l’OS : \`File.separator\` ; mais \`Path\` s’en charge.
- \`Files.move\` sans option échoue si la cible existe ; ajoutez \`StandardCopyOption.REPLACE_EXISTING\` si nécessaire.
- Les permissions POSIX ne s’appliquent pas à Windows : testez \`Files.getFileStore\` ou utilisez des options portables.

:::exam À retenir
- \`Path\` décrit un chemin ; \`Files\` réalise les opérations.
- \`resolve\` **ajoute** un segment, \`relativize\` calcule un chemin **relatif**, \`normalize\` retire \`.\` et \`..\`.
- \`createDirectories\` crée toute l’arborescence ; \`createDirectory\` exige que le parent existe.
- \`Files.list\`/\`walk\`/\`lines\` renvoient des streams **à fermer**.
- \`deleteIfExists\` évite une exception si le fichier est déjà absent.
:::

:::piege Suppression récursive
\`Files.delete\` refuse un dossier non vide. Pour nettoyer une arborescence, parcourez-la avec \`Files.walk\`, triez en **ordre inverse** (\`Comparator.reverseOrder()\`) pour supprimer les enfants avant les parents, puis appelez \`deleteIfExists\`. Vérifiez toujours que le chemin est bien celui du dossier temporaire créé.
:::`,
      examples: [
        {
          id: 'ch5-nio-demo',
          title: 'Créer une arborescence, lire, copier, déplacer et lister avec Path/Files',
          code: `import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public class Main {
    public static void main(String[] args) throws IOException {
        Path racine = Files.createTempDirectory("demo-nio-");
        try {
            Path docs = racine.resolve("documents");
            Path images = racine.resolve("images");
            Files.createDirectories(docs.resolve("archive"));
            Files.createDirectories(images);

            Path note = docs.resolve("note.txt");
            Files.writeString(note, "Première ligne\\nDeuxième ligne\\n", StandardCharsets.UTF_8);
            Files.writeString(docs.resolve("archive").resolve("ancien.txt"), "vieux", StandardCharsets.UTF_8);
            Files.writeString(images.resolve("logo.txt"), "image", StandardCharsets.UTF_8);

            System.out.println("note.txt existe : " + Files.exists(note));
            System.out.println("Taille de note.txt : " + Files.size(note));
            System.out.println("Est un dossier : " + Files.isDirectory(docs));
            System.out.println("Contenu :");
            for (String ligne : Files.readAllLines(note, StandardCharsets.UTF_8)) {
                System.out.println("  " + ligne);
            }

            System.out.println("Chemin relatif : " + racine.relativize(note));
            System.out.println("Nom du fichier : " + note.getFileName());
            System.out.println("Dossier parent : " + note.getParent().getFileName());
            System.out.println("Normalisé : " + docs.resolve("../images").normalize().getFileName());

            Path copie = docs.resolve("copie.txt");
            Files.copy(note, copie);
            System.out.println("Copie créée : " + Files.exists(copie));
            Path deplace = docs.resolve("final.txt");
            Files.move(copie, deplace);
            System.out.println("Après move, copie existe : " + Files.exists(copie)
                    + " ; final existe : " + Files.exists(deplace));

            List<String> noms;
            try (Stream<Path> flux = Files.list(docs)) {
                noms = flux.map(p -> p.getFileName().toString()).sorted().collect(Collectors.toList());
            }
            System.out.println("Contenu de documents : " + noms);

            List<String> tous;
            try (Stream<Path> flux = Files.walk(racine)) {
                tous = flux.filter(Files::isRegularFile)
                        .map(p -> racine.relativize(p).toString())
                        .sorted()
                        .collect(Collectors.toList());
            }
            System.out.println("Fichiers de l'arborescence : " + tous);

            Files.delete(deplace);
            System.out.println("final.txt supprimé : " + !Files.exists(deplace));
            Files.deleteIfExists(copie);
        } finally {
            try (Stream<Path> flux = Files.walk(racine)) {
                flux.sorted(Comparator.reverseOrder()).forEach(p -> {
                    try {
                        Files.deleteIfExists(p);
                    } catch (IOException e) {
                        throw new RuntimeException(e);
                    }
                });
            }
        }
        System.out.println("Nettoyage terminé : " + !Files.exists(racine));
    }
}
`,
          expected: `note.txt existe : true
Taille de note.txt : 32
Est un dossier : true
Contenu :
  Première ligne
  Deuxième ligne
Chemin relatif : documents/note.txt
Nom du fichier : note.txt
Dossier parent : documents
Normalisé : images
Copie créée : true
Après move, copie existe : false ; final existe : true
Contenu de documents : [archive, final.txt, note.txt]
Fichiers de l'arborescence : [documents/archive/ancien.txt, documents/final.txt, documents/note.txt, images/logo.txt]
final.txt supprimé : true
Nettoyage terminé : true
`,
          note: '`createDirectories` construit toute l’arborescence. `relativize` produit `documents/note.txt`, `normalize` transforme `documents/../images` en `images`. `Files.list` ne voit que le premier niveau, `Files.walk` descend récursivement ; les deux streams sont fermés.'
        }
      ]
    },
    {
      id: 'ch5-texte',
      title: 'Lire et écrire du texte : BufferedReader, BufferedWriter, Scanner et PrintWriter',
      content: `## Lire ligne par ligne avec BufferedReader

\`\`\`java
try (BufferedReader reader = Files.newBufferedReader(path, StandardCharsets.UTF_8)) {
    String ligne;
    while ((ligne = reader.readLine()) != null) {   // null = fin de fichier
        System.out.println(ligne);
    }
}
\`\`\`

\`readLine()\` renvoie **\`null\`** à la fin du flux (et non une chaîne vide). Il supprime le séparateur de ligne mais pas les espaces. Pour un gros fichier, préférez le stream paresseux \`Files.lines(path, charset)\` : il faut également le fermer.

\`\`\`java
try (Stream<String> lignes = Files.lines(path, StandardCharsets.UTF_8)) {
    long total = lignes.filter(l -> l.startsWith("2026")).count();
}
\`\`\`

## Écrire avec BufferedWriter ou PrintWriter

\`\`\`java
try (BufferedWriter writer = Files.newBufferedWriter(path, StandardCharsets.UTF_8)) {
    writer.write("nom;note");
    writer.newLine();          // séparateur portable
    writer.write("Amina;18");
    writer.flush();            // vide le tampon vers le fichier
}
\`\`\`

\`BufferedWriter.newLine()\` écrit le séparateur **de la plateforme** (\`\\n\` sur Linux, \`\\r\\n\` sur Windows). \`flush()\` force l’écriture du tampon ; la fermeture l’appelle implicitement.

\`PrintWriter\` ajoute des méthodes pratiques et **n’émet pas d’\`IOException\`** : il faut tester \`checkError()\`.

\`\`\`java
try (PrintWriter out = new PrintWriter(Files.newBufferedWriter(path, StandardCharsets.UTF_8))) {
    out.println("Rapport");
    out.printf(Locale.ROOT, "Moyenne : %.2f%n", 15.5);
    out.flush();
    if (out.checkError()) System.err.println("Erreur d'écriture");
}
\`\`\`

## Scanner sur un fichier

\`Scanner\` est pratique pour un format simple (mots, nombres), mais plus lent que \`BufferedReader\`.

\`\`\`java
try (Scanner sc = new Scanner(path, StandardCharsets.UTF_8)) {
    sc.useDelimiter("[;\\\\n]");
    while (sc.hasNext()) {
        System.out.println(sc.next());
    }
}
\`\`\`

\`hasNextLine()\`/\`nextLine()\` fonctionnent ligne par ligne ; \`nextInt()\` laisse le retour à la ligne dans le tampon (même piège qu’avec \`System.in\`). Sans donnée, \`next()\` lève \`NoSuchElementException\`.

## Encodage et performance

- Spécifiez **toujours** \`StandardCharsets.UTF_8\` (ou le charset réel du fichier).
- N’écrivez pas \`chaine += ligne\` dans une boucle sur un gros fichier : chaque concaténation crée un objet. Utilisez \`StringBuilder\` ou écrivez directement dans le \`BufferedWriter\`.
- \`System.lineSeparator()\` donne le séparateur courant ; \`%n\` dans \`printf\` fait de même.
- À la lecture, \`readLine()\` reconnaît \`\\n\`, \`\\r\\n\` et \`\\r\`.

:::exam À retenir
- \`readLine()\` renvoie \`null\` en fin de fichier.
- \`Files.newBufferedReader\`/\`newBufferedWriter\` acceptent un **charset explicite**.
- \`BufferedWriter.newLine()\` est portable ; \`flush()\` vide le tampon.
- \`PrintWriter\` ne lève pas d’\`IOException\` : contrôlez \`checkError()\`.
- \`Files.lines\` et \`Files.list\` renvoient des streams à **fermer**.
:::

:::piege Encodage par défaut et lignes vides
\`new FileReader(f)\` lit avec l’encodage de la plateforme : sur un fichier UTF-8, les accents peuvent devenir \`Ã©\`. Utilisez \`Files.newBufferedReader(f, UTF_8)\`. Et ne confondez pas \`readLine() == null\` (fin de flux) avec \`readLine().isEmpty()\` (ligne vide) : une ligne vide est une donnée légitime.
:::`,
      examples: [
        {
          id: 'ch5-texte-demo',
          title: 'Écrire un CSV, le relire et calculer un total',
          code: `import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

public class Main {
    record Vente(String produit, int quantite, double prix) {}

    public static void main(String[] args) throws IOException {
        Path dossier = Files.createTempDirectory("demo-texte-");
        Path fichier = dossier.resolve("ventes.csv");
        try {
            try (BufferedWriter writer = Files.newBufferedWriter(fichier, StandardCharsets.UTF_8)) {
                writer.write("produit;quantite;prix");
                writer.newLine();
                writer.write("clavier;2;25.50");
                writer.newLine();
                writer.write("souris;5;12.00");
                writer.newLine();
                writer.write("ecran;1;120.00");
                writer.newLine();
            }

            List<Vente> ventes = new ArrayList<>();
            int lignes = 0;
            try (BufferedReader reader = Files.newBufferedReader(fichier, StandardCharsets.UTF_8)) {
                String ligne;
                while ((ligne = reader.readLine()) != null) {
                    lignes++;
                    if (ligne.startsWith("produit")) {
                        continue;
                    }
                    String[] champs = ligne.split(";");
                    ventes.add(new Vente(champs[0], Integer.parseInt(champs[1]),
                            Double.parseDouble(champs[2])));
                }
            }

            System.out.println("Lignes lues (en-tête inclus) : " + lignes);
            System.out.println("Ventes : " + ventes.size());

            double total = 0;
            int unites = 0;
            for (Vente v : ventes) {
                total += v.quantite() * v.prix();
                unites += v.quantite();
            }
            System.out.printf(Locale.ROOT, "Unités : %d ; total : %.2f%n", unites, total);

            ventes.sort(Comparator.comparing(Vente::produit));
            for (Vente v : ventes) {
                System.out.printf(Locale.ROOT, "  %-8s x%d = %.2f%n",
                        v.produit(), v.quantite(), v.quantite() * v.prix());
            }

            try (BufferedReader reader = Files.newBufferedReader(fichier, StandardCharsets.UTF_8)) {
                long nb = reader.lines().filter(l -> l.contains(";")).count();
                System.out.println("Lignes avec séparateur : " + nb);
            }
        } finally {
            Files.deleteIfExists(fichier);
            Files.deleteIfExists(dossier);
        }
        System.out.println("Fichier supprimé : " + !Files.exists(fichier));
    }
}
`,
          expected: `Lignes lues (en-tête inclus) : 4
Ventes : 3
Unités : 8 ; total : 231.00
  clavier  x2 = 51.00
  ecran    x1 = 120.00
  souris   x5 = 60.00
Lignes avec séparateur : 4
Fichier supprimé : true
`,
          note: '`newBufferedWriter`/`newBufferedReader` imposent l’UTF-8. `newLine()` écrit le séparateur portable, `readLine()` renvoie `null` à la fin. Le CSV est découpé avec `split(";")`, les totaux calculés puis triés par produit. Le second passage utilise le stream `lines()`.'
        }
      ]
    },
    {
      id: 'ch5-twr',
      title: 'try-with-resources et AutoCloseable',
      content: `## AutoCloseable et Closeable

\`\`\`java
public interface AutoCloseable { void close() throws Exception; }        // Java 7
public interface Closeable extends AutoCloseable { void close() throws IOException; }
\`\`\`

Tout objet \`AutoCloseable\` peut être fermé automatiquement par un bloc **try-with-resources** (TWR). \`Closeable\` en est une sous-interface réservée aux flux d’E/S : elle restreint l’exception à \`IOException\`.

## Syntaxe

\`\`\`java
try (Ressource a = new Ressource("A");
     Ressource b = new Ressource("B")) {
    // utilisation
} catch (Exception e) {
    // traitement
} finally {
    // nettoyage éventuel
}
\`\`\`

- Java 7 : les ressources sont **déclarées** dans le \`try\`.
- Java 9 : une variable locale **effectivement finale** déjà déclarée peut être référencée : \`try (a) { ... }\`.
- Les ressources sont fermées **automatiquement**, même si le bloc lève une exception.
- Le \`catch\` et le \`finally\` restent optionnels et se placent après le \`try (...)\`.

## Ordre de fermeture

\`\`\`diagram
try (A a = new A(); B b = new B()) { ... }

ouverture A
ouverture B
  ... utilisation ...
fermeture B     ← dernière ouverte, première fermée
fermeture A
\`\`\`

Les ressources sont fermées dans l’ordre **inverse** de leur déclaration, comme une pile. C’est indispensable quand \`B\` dépend de \`A\` (par exemple un \`BufferedWriter\` qui enveloppe un \`FileWriter\`).

## Exceptions supprimées

Si le bloc \`try\` lève une exception **primaire** et qu’une \`close()\` lève à son tour une exception, la seconde n’est pas perdue : elle est **supprimée** (*suppressed*) et attachée à la primaire.

\`\`\`java
try {
    ...
} catch (Exception e) {
    for (Throwable s : e.getSuppressed()) {
        System.out.println("supprimée : " + s.getMessage());
    }
}
\`\`\`

C’est la grande supériorité du TWR sur un \`finally\` manuel : avec \`finally { res.close(); }\`, une exception de fermeture **écrase** l’exception initiale et fait perdre l’information.

## TWR vs finally

| Critère | \`finally\` manuel | try-with-resources |
|---|---|---|
| Fermeture garantie | oui, si bien écrit | **oui** |
| Ordre inverse | à coder | **automatique** |
| Exceptions supprimées | non (écrasement) | **oui** |
| Risque d’oubli | élevé | nul |
| Ressource \`null\` | \`NullPointerException\` possible | ignorée |

## Fuite de ressources

Ouvrir un flux sans le fermer garde un **descripteur de fichier** ouvert. Après quelques milliers d’ouvertures, le système refuse (\`Too many open files\`). Le TWR supprime ce risque, y compris en cas de \`return\` ou d’exception.

:::exam À retenir
- \`AutoCloseable.close()\` peut lever \`Exception\` ; \`Closeable.close()\` lève \`IOException\`.
- Fermeture en **ordre inverse** de déclaration.
- Une exception de \`close()\` est **supprimée** et accessible via \`getSuppressed()\`.
- Java 9+ autorise \`try (variableExistante)\` si elle est effectivement finale.
- \`finally\` reste utile pour un nettoyage qui n’est pas une ressource.
:::

:::piege close() qui lève
Une méthode \`close()\` ne doit pas masquer l’erreur principale. Laissez le TWR gérer la suppression, ou appelez \`addSuppressed\` vous-même. Ne fermez jamais deux fois la même ressource sans vérifier qu’elle est idempotente.
:::`,
      examples: [
        {
          id: 'ch5-twr-demo',
          title: 'Ordre de fermeture, exception primaire et exceptions supprimées',
          code: `public class Main {
    static class Ressource implements AutoCloseable {
        private final String nom;

        Ressource(String nom) {
            this.nom = nom;
            System.out.println("ouverture " + nom);
        }

        void utiliser() {
            System.out.println("utilisation " + nom);
        }

        @Override
        public void close() {
            System.out.println("fermeture " + nom);
        }
    }

    static class RessourceFragile implements AutoCloseable {
        private final String nom;

        RessourceFragile(String nom) {
            this.nom = nom;
            System.out.println("ouverture " + nom);
        }

        @Override
        public void close() {
            System.out.println("fermeture " + nom);
            throw new IllegalStateException("échec fermeture " + nom);
        }
    }

    public static void main(String[] args) {
        System.out.println("--- ordre de fermeture ---");
        try (Ressource a = new Ressource("A");
             Ressource b = new Ressource("B")) {
            a.utiliser();
            b.utiliser();
        }

        System.out.println("--- exception dans le try ---");
        try (Ressource c = new Ressource("C")) {
            c.utiliser();
            throw new IllegalArgumentException("erreur métier");
        } catch (IllegalArgumentException e) {
            System.out.println("capturée : " + e.getMessage());
        }

        System.out.println("--- exception supprimée ---");
        try (RessourceFragile d = new RessourceFragile("D")) {
            throw new IllegalArgumentException("erreur principale");
        } catch (IllegalArgumentException e) {
            System.out.println("principale : " + e.getMessage());
            for (Throwable s : e.getSuppressed()) {
                System.out.println("supprimée : " + s.getMessage());
            }
        }

        System.out.println("--- ressource déjà déclarée (Java 9+) ---");
        Ressource e = new Ressource("E");
        try (e) {
            e.utiliser();
        }
        System.out.println("fin");
    }
}
`,
          expected: `--- ordre de fermeture ---
ouverture A
ouverture B
utilisation A
utilisation B
fermeture B
fermeture A
--- exception dans le try ---
ouverture C
utilisation C
fermeture C
capturée : erreur métier
--- exception supprimée ---
ouverture D
fermeture D
principale : erreur principale
supprimée : échec fermeture D
--- ressource déjà déclarée (Java 9+) ---
ouverture E
utilisation E
fermeture E
fin
`,
          note: 'Les ressources se ferment en ordre inverse (`B` puis `A`). Même quand le `try` lève une exception, `close()` est appelé. L’échec de fermeture de `D` est **supprimé** sur l’exception primaire et récupéré via `getSuppressed()`.'
        }
      ]
    },
    {
      id: 'ch5-serialisation',
      title: 'Sérialisation Java : Serializable, transient et serialVersionUID',
      content: `## Le principe

La **sérialisation** transforme un graphe d’objets en une suite d’octets ; la **désérialisation** reconstruit les objets. Java utilise \`ObjectOutputStream.writeObject\` et \`ObjectInputStream.readObject\`.

\`\`\`java
try (ObjectOutputStream out = new ObjectOutputStream(new FileOutputStream(f))) {
    out.writeObject(utilisateur);
}

try (ObjectInputStream in = new ObjectInputStream(new FileInputStream(f))) {
    Utilisateur u = (Utilisateur) in.readObject();
}
\`\`\`

La classe doit implémenter l’interface **marqueur** \`java.io.Serializable\` (aucune méthode à écrire). Sinon : \`NotSerializableException\`. Tous les objets référencés par les champs doivent eux aussi être sérialisables.

## transient et static

| Élément | Sérialisé ? | Valeur après désérialisation |
|---|---|---|
| Champ d’instance ordinaire | **oui** | valeur enregistrée |
| Champ \`transient\` | **non** | valeur par défaut (\`null\`, \`0\`, \`false\`) |
| Champ \`static\` | **non** (lié à la classe) | valeur courante de la JVM |
| Référence \`null\` | oui (marqueur) | \`null\` |

\`transient\` protège les données sensibles (mot de passe, cache) ou les objets non sérialisables (flux, connexion).

## serialVersionUID

\`\`\`java
private static final long serialVersionUID = 2026L;
\`\`\`

C’est l’**empreinte de version** de la classe. À la désérialisation, la JVM compare l’UID du flux à celui de la classe chargée :

- UID identique → la désérialisation continue ;
- UID différent → **\`InvalidClassException\`**.

Si l’UID n’est pas déclaré, la JVM le **calcule** à partir de la structure de la classe (champs, méthodes, modificateurs). La moindre modification peut alors changer l’UID et rendre les anciens fichiers illisibles. **Déclarez toujours** un \`serialVersionUID\` explicite pour une classe destinée à être persistée.

## Évolution et compatibilité

- **Ajouter** un champ : l’ancien flux laisse le champ à sa valeur par défaut.
- **Supprimer** un champ : la valeur du flux est ignorée.
- **Changer** le type d’un champ ou la hiérarchie : incompatible → \`InvalidClassException\`.
- \`serialPersistentFields\` permet de décrire finement les champs persistés (cas avancé).
- Une classe \`record\` est sérialisable si elle implémente \`Serializable\`, mais le mécanisme privilégie les composants.

## Sécurité et interopérabilité

Ne **désérialisez jamais** des données provenant d’une source non fiable : une chaîne de gadgets peut exécuter du code arbitraire (*deserialization gadget chain*). Pour échanger avec d’autres langages ou APIs, préférez **JSON** ou **XML** ; la sérialisation Java est binaire, propre à Java et fragile face aux évolutions.

:::exam À retenir
- \`Serializable\` est une interface **marqueur** ; \`NotSerializableException\` sinon.
- \`transient\` et \`static\` ne sont **pas** sérialisés.
- \`serialVersionUID\` explicite évite les \`InvalidClassException\` involontaires.
- Le constructeur n’est **pas** appelé à la désérialisation.
- La désérialisation de données non fiables est une **faille de sécurité** majeure.
:::

:::piege transient et final
Un champ \`transient final\` ne peut pas être réaffecté après désérialisation : il vaut \`null\` (objet) ou la valeur par défaut (primitive). Évitez cette combinaison, ou utilisez \`readObject\` pour recalculer le champ.
:::`,
      examples: [
        {
          id: 'ch5-serialisation-demo',
          title: 'Sérialiser puis restaurer un objet avec un champ transient',
          code: `import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.ObjectInputStream;
import java.io.ObjectOutputStream;
import java.io.Serializable;
import java.nio.file.Files;
import java.nio.file.Path;

public class Main {
    static class Utilisateur implements Serializable {
        private static final long serialVersionUID = 2026L;
        private static int compteur = 0;

        private final String nom;
        private final int age;
        private final transient String motDePasse;

        Utilisateur(String nom, int age, String motDePasse) {
            this.nom = nom;
            this.age = age;
            this.motDePasse = motDePasse;
            compteur++;
        }

        @Override
        public String toString() {
            return "Utilisateur{nom='" + nom + "', age=" + age
                    + ", motDePasse='" + motDePasse + "'}";
        }
    }

    public static void main(String[] args) throws IOException, ClassNotFoundException {
        Path dossier = Files.createTempDirectory("demo-serial-");
        Path fichier = dossier.resolve("utilisateur.ser");
        try {
            Utilisateur avant = new Utilisateur("Amina", 21, "secret");
            System.out.println("Avant : " + avant);
            System.out.println("serialVersionUID : " + Utilisateur.serialVersionUID);

            try (ObjectOutputStream out = new ObjectOutputStream(
                    new FileOutputStream(fichier.toFile()))) {
                out.writeObject(avant);
            }
            System.out.println("Fichier non vide : " + (Files.size(fichier) > 0));

            Utilisateur apres;
            try (ObjectInputStream in = new ObjectInputStream(
                    new FileInputStream(fichier.toFile()))) {
                apres = (Utilisateur) in.readObject();
            }
            System.out.println("Après : " + apres);
            System.out.println("Nom conservé : " + apres.nom.equals("Amina"));
            System.out.println("Âge conservé : " + (apres.age == 21));
            System.out.println("Mot de passe (transient) : " + apres.motDePasse);
            System.out.println("Compteur statique après désérialisation : " + Utilisateur.compteur);
        } finally {
            Files.deleteIfExists(fichier);
            Files.deleteIfExists(dossier);
        }
        System.out.println("Fichier supprimé : " + !Files.exists(fichier));
    }
}
`,
          expected: `Avant : Utilisateur{nom='Amina', age=21, motDePasse='secret'}
serialVersionUID : 2026
Fichier non vide : true
Après : Utilisateur{nom='Amina', age=21, motDePasse='null'}
Nom conservé : true
Âge conservé : true
Mot de passe (transient) : null
Compteur statique après désérialisation : 1
Fichier supprimé : true
`,
          note: 'Le champ `transient motDePasse` n’est pas écrit : il revient à `null`. Le champ `static compteur` n’est pas sérialisé et le constructeur n’est pas appelé à la désérialisation, donc il reste à 1. Le `serialVersionUID` explicite garantit la compatibilité du flux.'
        }
      ]
    },
    {
      id: 'ch5-format-json',
      title: 'Formatage, dates et introduction à JSON',
      content: `## String.format et printf

\`\`\`java
System.out.printf(Locale.ROOT, "%-10s|%05d|%.2f|%x|%b%n", "Java", 42, 3.14159, 255, true);
String s = String.format(Locale.ROOT, "Total : %.2f", 1234.5);
\`\`\`

| Spécificateur | Effet | Exemple |
|---|---|---|
| \`%s\` | chaîne | \`Java\` |
| \`%d\` | entier | \`42\` |
| \`%f\` / \`%.2f\` | réel, 6 décimales par défaut / 2 décimales | \`3.14\` |
| \`%e\` | notation scientifique | \`1.23e+03\` |
| \`%x\` / \`%X\` | hexadécimal minuscule / majuscule | \`ff\` / \`FF\` |
| \`%b\` | booléen | \`true\` |
| \`%c\` | caractère | \`A\` |
| \`%n\` | séparateur de ligne portable | |
| \`%-10s\` | largeur minimale 10, aligné à gauche | \`Java      \` |
| \`%05d\` | largeur 5, complété par des zéros | \`00042\` |
| \`%%\` | caractère \`%\` littéral | \`%\` |

## Locale : point ou virgule ?

\`Locale.ROOT\` impose les conventions neutres (point décimal, pas de séparateur de milliers) : idéal pour les fichiers, les logs et les tests **déterministes**. \`Locale.FRANCE\` utilise la virgule et l’espace insécable :

\`\`\`java
String.format(Locale.ROOT, "%.2f", 1234.5);     // 1234.50
String.format(Locale.FRANCE, "%.2f", 1234.5);   // 1234,50
NumberFormat.getCurrencyInstance(Locale.FRANCE).format(1234.5);  // 1 234,50 €
\`\`\`

Pour un montant affiché à un utilisateur français, utilisez \`Locale.FRANCE\` ; pour un format d’échange (CSV, JSON, nom de fichier), utilisez \`Locale.ROOT\`.

## Dates avec java.time

\`\`\`java
LocalDate date = LocalDate.of(2026, 12, 19);
date.format(DateTimeFormatter.ISO_LOCAL_DATE);            // 2026-12-19
date.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));   // 19/12/2026
LocalDate.parse("2026-12-19");                            // ISO par défaut
LocalDate.parse("19/12/2026", DateTimeFormatter.ofPattern("dd/MM/yyyy"));
\`\`\`

Les objets \`java.time\` sont **immuables** et **thread-safe** (contrairement à \`SimpleDateFormat\`). \`DateTimeFormatter\` l’est aussi et peut être partagé. Une chaîne invalide lève \`DateTimeParseException\`.

## Concaténation propre

\`String.join(";", liste)\` et \`StringJoiner\` (avec préfixe, suffixe et délimiteur) évitent les virgules finales :

\`\`\`java
StringJoiner json = new StringJoiner(",", "{", "}");
json.add("\\"a\\":1").add("\\"b\\":2");   // {"a":1,"b":2}
\`\`\`

## JSON : les bases

Un document JSON est composé de :

- **objets** : \`{ "clé": valeur, ... }\` (clés entre guillemets doubles) ;
- **tableaux** : \`[ valeur, ... ]\` ;
- **types** : chaîne \`"..."\`, nombre \`42\` ou \`3.14\`, booléen \`true\`/\`false\`, \`null\` ;
- pas de virgule finale, pas de commentaire.

Les caractères spéciaux d’une chaîne s’échappent avec un antislash : \`\\"\`, \`\\\\\`, \`\\n\`, \`\\t\`, \`\\u00e9\`. Un JSON valide est encodé en **UTF-8**.

:::exam À retenir
- \`%n\` est portable ; \`\\n\` est un saut de ligne Unix.
- \`Locale.ROOT\` garantit un point décimal et des sorties reproductibles.
- \`DateTimeFormatter\` est immuable et thread-safe ; \`SimpleDateFormat\` ne l’est pas.
- En JSON, les clés et les chaînes utilisent des **guillemets doubles**.
- Pour produire ou lire du JSON en production, utilisez **Jackson** ou **Gson** plutôt qu’une concaténation manuelle.
:::

:::piege Concaténer du JSON à la main
Une concaténation naïve casse dès qu’une valeur contient un guillemet, un antislash ou un saut de ligne. Pour un exercice, échappez au minimum \`"\` et \`\\\` ; en production, sérialisez avec une bibliothèque dédiée. Ne construisez jamais un JSON par \`toString()\` d’une Map sans contrôler l’ordre et l’échappement.
:::`,
      examples: [
        {
          id: 'ch5-format-json-demo',
          title: 'Facture formatée et JSON produit manuellement',
          code: `import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.StringJoiner;

public class Main {
    record Ligne(String designation, int quantite, double prixUnitaire) {
        double total() { return quantite * prixUnitaire; }
    }

    public static void main(String[] args) {
        Ligne[] lignes = {
            new Ligne("Clavier mécanique", 2, 249.5),
            new Ligne("Souris sans fil", 3, 89.99),
            new Ligne("Écran 27 pouces", 1, 1299.0)
        };

        double totalHT = 0;
        for (Ligne l : lignes) {
            totalHT += l.total();
        }
        double tva = totalHT * 0.20;
        double totalTTC = totalHT + tva;

        System.out.println("FACTURE N° 2026-0042");
        System.out.println("Date : " + LocalDate.of(2026, 12, 19)
                .format(DateTimeFormatter.ISO_LOCAL_DATE));
        System.out.printf(Locale.ROOT, "%-20s %5s %10s %12s%n",
                "Désignation", "Qté", "P.U.", "Total");
        for (Ligne l : lignes) {
            System.out.printf(Locale.ROOT, "%-20s %5d %10.2f %12.2f%n",
                    l.designation(), l.quantite(), l.prixUnitaire(), l.total());
        }
        System.out.printf(Locale.ROOT, "%-20s %5s %10s %12.2f%n", "Total HT", "", "", totalHT);
        System.out.printf(Locale.ROOT, "%-20s %5s %10s %12.2f%n", "TVA 20%", "", "", tva);
        System.out.printf(Locale.ROOT, "%-20s %5s %10s %12.2f%n", "Total TTC", "", "", totalTTC);

        StringJoiner json = new StringJoiner(",", "{", "}");
        json.add("\\"numero\\":\\"2026-0042\\"");
        json.add("\\"date\\":\\"2026-12-19\\"");
        StringJoiner articles = new StringJoiner(",", "[", "]");
        for (Ligne l : lignes) {
            articles.add("{\\"designation\\":\\"" + l.designation()
                    + "\\",\\"quantite\\":" + l.quantite()
                    + ",\\"prix\\":" + String.format(Locale.ROOT, "%.2f", l.prixUnitaire()) + "}");
        }
        json.add("\\"articles\\":" + articles);
        json.add("\\"totalTTC\\":" + String.format(Locale.ROOT, "%.2f", totalTTC));
        System.out.println("JSON : " + json);

        System.out.println("Jointure : " + String.join(";", "clavier", "souris", "ecran"));
        System.out.println("Format : " + String.format(Locale.ROOT,
                "code=%05d hex=%x bool=%b", 42, 255, true));
        System.out.println("Prix formaté : " + String.format(Locale.ROOT, "%.2f", 1234.5));
    }
}
`,
          expected: `FACTURE N° 2026-0042
Date : 2026-12-19
Désignation            Qté       P.U.        Total
Clavier mécanique        2     249.50       499.00
Souris sans fil          3      89.99       269.97
Écran 27 pouces          1    1299.00      1299.00
Total HT                                   2067.97
TVA 20%                                     413.59
Total TTC                                  2481.56
JSON : {"numero":"2026-0042","date":"2026-12-19","articles":[{"designation":"Clavier mécanique","quantite":2,"prix":249.50},{"designation":"Souris sans fil","quantite":3,"prix":89.99},{"designation":"Écran 27 pouces","quantite":1,"prix":1299.00}],"totalTTC":2481.56}
Jointure : clavier;souris;ecran
Format : code=00042 hex=ff bool=true
Prix formaté : 1234.50
`,
          note: '`Locale.ROOT` garantit le point décimal et une largeur stable (`%-20s`, `%05d`). `StringJoiner` assemble un JSON valide sans virgule finale. En production, une bibliothèque comme Jackson ou Gson gérerait l’échappement et la sérialisation.'
        }
      ]
    }
  ]
});
