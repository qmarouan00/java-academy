window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch9',
  number: 9,
  title: 'Tests Unitaires et Qualité Logicielle',
  duration: '3 h 00',
  description: 'Garantir la qualité d’une application Java : tests unitaires et pyramide des tests, JUnit 5 (assertions, cycle de vie, tests paramétrés, exceptions et timeouts), isolation avec Mockito, TDD, couverture JaCoCo et qualité en intégration continue.',
  topics: [
    {
      id: 'ch9-intro',
      title: 'Pourquoi tester ? Tests unitaires, pyramide des tests et TDD',
      content: `## Pourquoi tester ?

Un logiciel n’est jamais sans défaut. Le coût d’un bug **augmente avec le moment où il est détecté** : une erreur repérée à la compilation ou en test unitaire coûte quelques minutes ; la même erreur en production peut coûter des heures d’intervention, des données corrompues, voire des vies humaines (Ariane 5 en 1996, Therac-25, incident de Knight Capital en 2012). Le **test logiciel** est l’activité qui consiste à **détecter** les écarts entre le comportement attendu et le comportement réel.

Un **test unitaire** vérifie une **unité de code** (souvent une méthode ou une classe) de façon :

| Critère | Signification |
|---|---|
| **Isolé** | Ne dépend ni de la base, ni du réseau, ni d’un autre test |
| **Rapide** | Quelques millisecondes ; des milliers de tests en secondes |
| **Automatique** | Exécuté par un outil (JUnit, Maven/Gradle), sans intervention manuelle |
| **Déterministe** | Même résultat à chaque exécution (pas de date, d’aléatoire, d’ordre) |
| **Répétable** | Même résultat sur n’importe quelle machine et à tout moment |

## La pyramide des tests

\`\`\`diagram
                    ▲
                   ╱ ╲          E2E / UI (peu nombreux, lents, fragiles)
                  ╱   ╲         Parcours complet navigateur ou application
                 ╱─────╲
                ╱       ╲       Tests d'intégration
               ╱         ╲      Service + BDD, API HTTP, modules réels
              ╱───────────╲
             ╱             ╲    Tests unitaires (très nombreux, rapides, isolés)
            ╱───────────────╲   JUnit 5, Mockito
           ╱─────────────────╲
\`\`\`

| Niveau | Périmètre | Vitesse | Coût de maintenance | Exemples |
|---|---|---|---|---|
| **Unitaire** | Une classe/méthode isolée | ms | Faible | \`CalculatriceTest\`, \`ServiceTest\` avec mock |
| **Intégration** | Plusieurs modules / infrastructure | 100 ms à s | Moyen | Service + base H2, appel HTTP simulé |
| **End-to-End** | Système complet | secondes à minutes | Élevé | Selenium, TestFX, Cypress |

La pyramide recommande **beaucoup de tests unitaires**, moins d’intégration, très peu d’E2E. L’anti-patron « cône de glace » (beaucoup d’E2E manuels, peu d’unitaires) coûte cher et décourage les livraisons.

## Boîte noire et boîte blanche

| | Boîte noire | Boîte blanche |
|---|---|---|
| Connaissance du code | Aucune : on teste le **contrat** | On connaît l’implémentation |
| Base des cas | Spécification, entrées/sorties | Branches, chemins, conditions |
| Exemple | \`ajouter(2, 3)\` retourne \`5\` | Couvrir les branches \`si pair\` / \`si impair\` |
| Risque | Oublier des cas internes | Tester la structure au lieu du comportement |

Un bon test unitaire est surtout **boîte noire** au niveau de l’API publique : il doit survivre à une réécriture interne. La couverture (boîte blanche) sert de **filet de sécurité** pour repérer les branches non testées, pas d’objectif en soi.

## Tests de régression et TDD

Un **test de régression** est un test écrit pour un bug déjà corrigé : il échouait avant la correction, il passe après, et il empêche le bug de revenir.

Le **TDD** (*Test-Driven Development*) inverse l’ordre habituel :

\`\`\`diagram
   ┌──────────────────────── RED ────────────────────────┐
   │ Écrire un test qui échoue (le comportement n'existe │
   │ pas encore)                                         │
   └──────────────────────────┬──────────────────────────┘
                              ▼
   ┌──────────────────────── GREEN ──────────────────────┐
   │ Écrire le code le plus simple qui fait passer       │
   │ le test                                             │
   └──────────────────────────┬──────────────────────────┘
                              ▼
   ┌────────────────────── REFACTOR ─────────────────────┐
   │ Améliorer la conception sans changer le comportement│
   │ (les tests restent verts)                           │
   └──────────────────────────┬──────────────────────────┘
                              └──────────────▶ recommencer
\`\`\`

## Avantages et limites

**Avantages** : détection précoce, confiance pour refactorer, documentation exécutable du comportement, conception plus modulaire (un code difficile à tester est souvent mal découplé), réduction du temps de débogage, filet pour l’intégration continue.

**Limites** : un test ne prouve pas l’absence de bugs ; des tests mal écrits coûtent plus qu’ils ne rapportent ; les tests d’interface sont fragiles ; la couverture 100 % ne garantit ni la qualité des assertions ni la couverture des cas métier.

## Qualité gates et automatisation

Un **quality gate** est un ensemble de critères bloquants avant fusion ou livraison : tous les tests passent, pas de vulnérabilité critique, couverture minimale, dette technique maîtrisée. Les tests manuels restent utiles (exploration, ergonomie) mais le socle doit être **automatisé** et exécuté à chaque commit (\`mvn test\`, CI/CD).

:::exam Définitions à connaître
- **Test unitaire** : rapide, isolé, automatisé, déterministe, vérifie une unité de code.
- **Pyramide** : unitaires (base, nombreux) → intégration (milieu) → E2E (sommet, rares).
- **Test de régression** : protège contre la réapparition d’un bug corrigé.
- **TDD** : Rouge → Vert → Refactor, par petits pas.
- **Boîte noire** : basé sur le contrat ; **boîte blanche** : basé sur le code et ses branches.
:::

:::piege Un test sans assertion n’est pas un test
Un test qui appelle une méthode sans vérifier son résultat (ou qui attrape une exception sans échouer) passe **toujours** : il donne une fausse sensation de sécurité et fausse la couverture. Chaque test doit porter au moins une **assertion significative**.
:::

:::astuce Commencer petit
Écrivez d’abord les tests des règles métier pures (calculs, validation, conversions) : rapides et sans dépendance. Ajoutez ensuite les tests de service avec des doublures, puis quelques tests d’intégration ciblés.
:::
`,
      examples: [
        {
          id: 'ch9-intro-demo',
          title: 'Mini-campagne de tests : détecter une régression dans une calculatrice',
          code: `public class Main {

    static class Calculatrice {
        int addition(int a, int b) { return a + b; }
        int soustraction(int a, int b) { return a - b; }
        int division(int a, int b) {
            if (b == 0) throw new IllegalArgumentException("division par zero");
            return a / b;
        }
        boolean estPair(int n) { return n % 2 == 1; } // BUG volontaire (v1)
    }

    static class CalculatriceCorrigee extends Calculatrice {
        boolean estPair(int n) { return n % 2 == 0; }
    }

    static class MiniRunner {
        private int ok = 0;
        private int echecs = 0;

        void verifier(String nom, boolean condition) {
            if (condition) {
                ok++;
                System.out.println("[OK]    " + nom);
            } else {
                echecs++;
                System.out.println("[ECHEC] " + nom);
            }
        }

        void echecAttendu(String nom, String attendu, String obtenu) {
            echecs++;
            System.out.println("[ECHEC] " + nom + " : attendu " + attendu + ", obtenu " + obtenu);
        }

        void resume() {
            System.out.println("Resultat : " + ok + "/" + (ok + echecs) + " tests reussis");
        }
    }

    static boolean leveIllegalArgument(Calculatrice c, int a, int b) {
        try {
            c.division(a, b);
            return false;
        } catch (IllegalArgumentException e) {
            return "division par zero".equals(e.getMessage());
        }
    }

    static void campagne(Calculatrice c, String titre) {
        System.out.println("=== " + titre + " ===");
        MiniRunner runner = new MiniRunner();
        runner.verifier("addition(2, 3) = 5", c.addition(2, 3) == 5);
        runner.verifier("division(10, 2) = 5", c.division(10, 2) == 5);
        runner.verifier("division par zero leve IllegalArgumentException", leveIllegalArgument(c, 1, 0));

        for (int n : new int[]{0, 4, -4, 7}) {
            boolean obtenu = c.estPair(n);
            boolean attendu = n % 2 == 0;
            if (obtenu == attendu) {
                runner.verifier("estPair(" + n + ") = " + attendu, true);
            } else {
                runner.echecAttendu("estPair(" + n + ")", String.valueOf(attendu), String.valueOf(obtenu));
            }
        }
        runner.resume();
        System.out.println();
    }

    public static void main(String[] args) {
        campagne(new Calculatrice(), "Campagne 1 : version buguee");
        campagne(new CalculatriceCorrigee(), "Campagne 2 : apres correction");
        System.out.println("La correction a ete guidee par les tests : estPair doit utiliser n % 2 == 0.");
    }
}
`,
          expected: `=== Campagne 1 : version buguee ===
[OK]    addition(2, 3) = 5
[OK]    division(10, 2) = 5
[OK]    division par zero leve IllegalArgumentException
[ECHEC] estPair(0) : attendu true, obtenu false
[ECHEC] estPair(4) : attendu true, obtenu false
[ECHEC] estPair(-4) : attendu true, obtenu false
[ECHEC] estPair(7) : attendu false, obtenu true
Resultat : 3/7 tests reussis

=== Campagne 2 : apres correction ===
[OK]    addition(2, 3) = 5
[OK]    division(10, 2) = 5
[OK]    division par zero leve IllegalArgumentException
[OK]    estPair(0) = true
[OK]    estPair(4) = true
[OK]    estPair(-4) = true
[OK]    estPair(7) = false
Resultat : 7/7 tests reussis

La correction a ete guidee par les tests : estPair doit utiliser n % 2 == 0.
`,
          note: 'Mini-runner en Java pur (aucune bibliothèque) : une première version buguée de `Calculatrice.estPair` fait échouer la campagne (`3/7`), la version corrigée passe `7/7`. Le message d’échec montre comment un suite de tests guide la correction.'
        }
      ]
    },
    {
      id: 'ch9-junit',
      title: 'JUnit 5 : premier test, assertions et organisation',
      content: `## JUnit 4 vs JUnit 5

**JUnit** est le framework de tests unitaires de référence en Java. **JUnit 5** (2017) regroupe trois modules : *Platform* (exécution), *Jupiter* (API de programmation) et *Vintage* (compatibilité JUnit 4). Les annotations et le nom des packages changent : \`org.junit.jupiter.api.Test\`.

| | JUnit 4 | JUnit 5 (Jupiter) |
|---|---|---|
| Annotation de test | \`org.junit.Test\` | \`org.junit.jupiter.api.Test\` |
| Setup par test | \`@Before\` / \`@After\` | \`@BeforeEach\` / \`@AfterEach\` |
| Setup global | \`@BeforeClass\` (static) | \`@BeforeAll\` (static) |
| Assertions | \`org.junit.Assert\` | \`org.junit.jupiter.api.Assertions\` |
| Message d’échec | **premier** argument | **dernier** argument |
| Exceptions | \`@Test(expected=…)\` / \`ExpectedException\` | \`assertThrows(…)\` |
| Paramétrés | \`@RunWith(Parameterized.class)\` | \`@ParameterizedTest\` + \`@ValueSource\` |
| Exécution | \`@RunWith\` | \`@ExtendWith\` |

## Dépendance Maven et configuration

\`\`\`xml
<dependency>
    <groupId>org.junit.jupiter</groupId>
    <artifactId>junit-jupiter</artifactId>
    <version>5.10.2</version>
    <scope>test</scope>
</dependency>

<plugin>
    <groupId>org.apache.maven.plugins</groupId>
    <artifactId>maven-surefire-plugin</artifactId>
    <version>3.2.5</version>
</plugin>
\`\`\`

Le plugin **Surefire** exécute les tests pendant \`mvn test\`. Par convention :

- les sources de test sont dans \`src/test/java\` (mêmes packages que le code testé) ;
- les ressources dans \`src/test/resources\` ;
- les classes de test se nomment \`*Test\`, \`*Tests\` ou \`Test*\` (\`CalculatriceTest\`) ;
- les méthodes de test sont \`void\`, sans paramètre (sauf tests paramétrés), et **package-private** ou \`public\`.

## Premier test JUnit 5

\`\`\`java
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CalculatriceTest {

    private final Calculatrice calc = new Calculatrice();

    @Test
    void addition_deuxEntiers_positifs_retourneLaSomme() {
        // Arrange
        int a = 2;
        int b = 3;
        // Act
        int resultat = calc.addition(a, b);
        // Assert
        assertEquals(5, resultat);
    }

    @Test
    void division_parZero_leveIllegalArgumentException() {
        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> calc.division(10, 0));
        assertEquals("Le diviseur doit être strictement positif", ex.getMessage());
    }

    @Test
    void moyenne_listeVide_retourneZero() {
        assertEquals(0.0, calc.moyenne(java.util.List.of()), 0.0001);
    }
}
\`\`\`

## Les assertions de \`Assertions\`

| Méthode | Vérifie |
|---|---|
| \`assertEquals(attendu, obtenu)\` | Égalité (plus surcharges : primitives, \`Object\`, \`double\` avec **delta**) |
| \`assertNotEquals(surprise, obtenu)\` | Différence |
| \`assertTrue(condition)\` / \`assertFalse(condition)\` | Booléen |
| \`assertNull(objet)\` / \`assertNotNull(objet)\` | Nullité |
| \`assertSame(attendu, obtenu)\` / \`assertNotSame\` | **Identité** (\`==\`) |
| \`assertArrayEquals(attendu, obtenu)\` | Contenu d’un tableau |
| \`assertIterableEquals(attendu, obtenu)\` | Contenu d’un \`Iterable\` dans l’ordre |
| \`assertAll(...)\` | Exécute **toutes** les assertions et rapporte toutes les erreurs |
| \`assertThrows(type, executable)\` | Lève l’exception attendue et la retourne |
| \`assertDoesNotThrow(executable)\` | Aucune exception levée |

Pour les \`double\`, \`assertEquals(attendu, obtenu, delta)\` est **obligatoire** : comparaison avec tolérance \`delta\`.

\`\`\`java
assertAll("etudiant",
        () -> assertEquals("Amina", etudiant.getNom()),
        () -> assertEquals(17.5, etudiant.getNote(), 0.01),
        () -> assertNotNull(etudiant.getEmail()));

assertEquals(0.1 + 0.2, 0.3, 1e-9); // ok avec delta
\`\`\`

Le **message** d’échec est le **dernier** paramètre (une \`String\` ou un \`Supplier<String>\`) :

\`\`\`java
assertEquals(5, resultat, "addition(2, 3) doit valoir 5");
assertTrue(estValide, () -> "note invalide : " + note);
\`\`\`

## Le patron AAA et le nommage

Un test lisible suit **Arrange – Act – Assert** :

1. **Arrange** : préparer les données, créer les objets.
2. **Act** : exécuter **l’action** testée (un seul appel).
3. **Assert** : vérifier le résultat ou l’exception.

Le nom doit décrire le **comportement** : \`nomMethode_condition_resultatAttendu\` (par exemple \`rechercher_idInconnu_leveEtudiantIntrouvableException\`), et non \`test1\` ou \`testRechercher\`.

:::exam JUnit 5
- Le message d’échec se place **en dernier** dans les assertions JUnit 5 (souvent en premier en JUnit 4).
- \`assertEquals\` sur des \`double\` exige un **delta** (3ᵉ argument) : \`assertEquals(4.5, moyenne, 0.001)\`.
- \`assertSame\` compare les **références**, \`assertEquals\` le **contenu** (\`equals\`).
- \`assertEquals\` sur deux tableaux ne compare pas le contenu : utilisez \`assertArrayEquals\`.
- \`@Test\` vient de \`org.junit.jupiter.api.Test\` et la classe de test n’a pas besoin d’être \`public\`.
- Un test doit être **indépendant** : il ne doit pas dépendre de l’ordre d’exécution des autres.
:::

:::piege Erreurs classiques
- Oublier le delta : \`assertEquals(0.3, 0.1 + 0.2)\` compile mais échoue (0.30000000000000004).
- Comparer des \`Integer\` avec \`assertSame\` : au-delà de 127, le cache ne s’applique plus et le test échoue.
- Tester plusieurs comportements dans une seule méthode : en cas d’échec, on ne sait pas lequel a échoué. Préférez \`assertAll\` ou plusieurs tests.
- Tester des méthodes \`private\` : si c’est nécessaire, c’est un signe que la responsabilité doit être extraite dans une classe testable.
:::

:::astuce Imports statiques
\`import static org.junit.jupiter.api.Assertions.*;\` rend les tests plus lisibles. En cas de conflit avec \`org.junit.Assert\` (projet mixte), importez précisément les méthodes utiles.
:::
`,
      examples: [
        {
          id: 'ch9-junit-demo',
          title: 'Mini framework JUnit : @MonTest, @AvantChaque et exécution par réflexion',
          code: `import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Comparator;

public class Main {

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    @interface MonTest { }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    @interface AvantChaque { }

    static class AssertionException extends RuntimeException {
        AssertionException(String message) { super(message); }
    }

    static class Assertions {
        static void assertEquals(int attendu, int obtenu) {
            if (attendu != obtenu) throw new AssertionException("attendu " + attendu + " mais obtenu " + obtenu);
        }

        static void assertEquals(String attendu, String obtenu) {
            if (!attendu.equals(obtenu)) throw new AssertionException("attendu \\"" + attendu + "\\" mais obtenu \\"" + obtenu + "\\"");
        }

        static void assertTrue(boolean condition, String message) {
            if (!condition) throw new AssertionException(message);
        }

        static <T extends Throwable> T assertThrows(Class<T> type, Runnable action) {
            try {
                action.run();
            } catch (Throwable t) {
                if (type.isInstance(t)) return type.cast(t);
                throw new AssertionException("type attendu " + type.getSimpleName() + " mais " + t.getClass().getSimpleName());
            }
            throw new AssertionException("aucune exception levee (attendu " + type.getSimpleName() + ")");
        }
    }

    static class Calculatrice {
        int addition(int a, int b) { return a + b; }
        int division(int a, int b) {
            if (b <= 0) throw new IllegalArgumentException("Le diviseur doit etre positif");
            return a / b;
        }
        boolean estPair(int n) { return n % 2 == 0; }
    }

    static class CalculatriceTest {
        private Calculatrice calc;

        @AvantChaque
        void preparer() {
            calc = new Calculatrice();
            System.out.println("  [AvantChaque] nouvelle instance de Calculatrice");
        }

        @MonTest
        void test01_addition() {
            Assertions.assertEquals(5, calc.addition(2, 3));
        }

        @MonTest
        void test02_division() {
            Assertions.assertEquals(5, calc.division(10, 2));
        }

        @MonTest
        void test03_divisionParZero() {
            IllegalArgumentException e = Assertions.assertThrows(
                    IllegalArgumentException.class, () -> calc.division(1, 0));
            Assertions.assertEquals("Le diviseur doit etre positif", e.getMessage());
        }

        @MonTest
        void test04_estPair() {
            Assertions.assertTrue(calc.estPair(4), "4 doit etre pair");
            Assertions.assertTrue(!calc.estPair(7), "7 doit etre impair");
        }

        @MonTest
        void test05_echecVolontaire() {
            Assertions.assertEquals(4, calc.addition(2, 3));
        }
    }

    static void lancer(Class<?> classe) throws Exception {
        Method[] methodes = classe.getDeclaredMethods();
        Arrays.sort(methodes, Comparator.comparing(Method::getName));

        int reussis = 0;
        int echecs = 0;
        int total = 0;

        System.out.println("=== Runner maison : " + classe.getSimpleName() + " ===");
        for (Method m : methodes) {
            if (!m.isAnnotationPresent(MonTest.class)) continue;
            total++;

            Object instance = classe.getDeclaredConstructor().newInstance();
            for (Method avant : methodes) {
                if (avant.isAnnotationPresent(AvantChaque.class)) {
                    avant.setAccessible(true);
                    avant.invoke(instance);
                }
            }

            m.setAccessible(true);
            try {
                m.invoke(instance);
                reussis++;
                System.out.println("Test " + m.getName() + " : OK");
            } catch (InvocationTargetException e) {
                echecs++;
                Throwable cause = e.getCause();
                String message = cause instanceof AssertionException ? cause.getMessage() : cause.toString();
                System.out.println("Test " + m.getName() + " : ECHEC — " + message);
            }
        }
        System.out.println("Resume : " + reussis + " reussis, " + echecs + " echec(s), " + total + " test(s)");
    }

    public static void main(String[] args) throws Exception {
        lancer(CalculatriceTest.class);
    }
}
`,
          expected: `=== Runner maison : CalculatriceTest ===
  [AvantChaque] nouvelle instance de Calculatrice
Test test01_addition : OK
  [AvantChaque] nouvelle instance de Calculatrice
Test test02_division : OK
  [AvantChaque] nouvelle instance de Calculatrice
Test test03_divisionParZero : OK
  [AvantChaque] nouvelle instance de Calculatrice
Test test04_estPair : OK
  [AvantChaque] nouvelle instance de Calculatrice
Test test05_echecVolontaire : ECHEC — attendu 4 mais obtenu 5
Resume : 4 reussis, 1 echec(s), 5 test(s)
`,
          note: 'Simulation du fonctionnement de JUnit 5 en Java pur : annotations personnalisées `@MonTest` et `@AvantChaque` (`RUNTIME`), helper d’assertions, runner qui découvre les méthodes par réflexion, crée une instance par test, exécute les méthodes de préparation et affiche `OK` / `ECHEC`. Le vrai code JUnit 5 est dans la leçon.'
        }
      ]
    },
    {
      id: 'ch9-cycle-param',
      title: 'Cycle de vie, tests paramétrés et affichage',
      content: `## Le cycle de vie d’un test JUnit 5

Par défaut, JUnit crée une **nouvelle instance** de la classe de test pour **chaque** méthode \`@Test\`. Les tests sont donc isolés : les champs d’instance sont neufs à chaque fois.

| Annotation | Moment | Portée | Remarque |
|---|---|---|---|
| \`@BeforeAll\` | Une fois avant tous les tests | **static** (sauf \`PER_CLASS\`) | Ouverture de ressources partagées |
| \`@BeforeEach\` | Avant chaque \`@Test\` | instance | Initialisation des données de test |
| \`@AfterEach\` | Après chaque \`@Test\` | instance | Nettoyage (fichiers, mocks) |
| \`@AfterAll\` | Une fois après tous les tests | **static** | Fermeture des ressources |
| \`@DisplayName\` | Affichage | classe / méthode | Nom lisible dans le rapport |
| \`@Disabled\` | Ignore le test | classe / méthode | À utiliser temporairement |
| \`@Tag("rapide")\` | Filtrage | classe / méthode | Sélection via Maven \`-Dgroups\` |
| \`@Nested\` | Regroupe des tests | classe interne | Contexte commun |
| \`@TestInstance(PER_CLASS)\` | Une instance pour la classe | classe | \`@BeforeAll\` peut être non static |

Ordre d’exécution : \`@BeforeAll\` → pour chaque test (\`@BeforeEach\` → \`@Test\` → \`@AfterEach\`) → \`@AfterAll\`. L’**ordre des tests** n’est pas garanti : deux tests ne doivent jamais dépendre l’un de l’autre.

\`\`\`java
class PanierTest {

    private Panier panier;

    @BeforeAll
    static void avantTout() {
        System.out.println("Ouverture d'une ressource unique");
    }

    @BeforeEach
    void avantChaque() {
        panier = new Panier(10); // instance neuve pour chaque test
    }

    @AfterEach
    void apresChaque() {
        panier.vider();
    }

    @Test
    @DisplayName("Ajouter un article augmente le total")
    void ajouter_augmenteLeTotal() {
        panier.ajouter(new Article("Livre", 15.0));
        assertEquals(15.0, panier.getTotal(), 0.01);
    }

    @Test
    @Disabled("Fonctionnalité de remise en cours de développement")
    void remise_appliquee() { /* … */ }

    @Nested
    class PanierVide {
        @Test
        void total_estZero() {
            assertEquals(0.0, panier.getTotal());
        }
    }
}
\`\`\`

## Tests paramétrés : une méthode, plusieurs jeux de données

\`@ParameterizedTest\` (module \`junit-jupiter-params\`, inclus dans \`junit-jupiter\`) exécute la même méthode pour chaque source de données :

| Source | Exemple | Cas d’usage |
|---|---|---|
| \`@ValueSource\` | \`ints = {1, 2, 3}\`, \`strings = {"a", "b"}\` | Valeurs simples |
| \`@CsvSource\` | \`"2, true", "3, false"\` | Plusieurs paramètres, inline |
| \`@CsvFileSource\` | \`resources = "/cas.csv"\` | Jeux de données volumineux |
| \`@MethodSource\` | \`"casEstPair"\` (méthode \`static Stream<Arguments>\`) | Données calculées/objets |
| \`@EnumSource\` | \`value = Jour.class\` | Toutes les constantes d’une énumération |
| \`@NullAndEmptySource\` | chaîne \`null\` puis \`""\` | Chaînes vides |

\`\`\`java
@ParameterizedTest(name = "estPair({0}) doit valoir {1}")
@CsvSource({
        "2, true",
        "3, false",
        "0, true",
        "-4, true",
        "7, false"
})
void estPair_cas(int entree, boolean attendu) {
    assertEquals(attendu, new Calculatrice().estPair(entree));
}

@ParameterizedTest
@NullAndEmptySource
@ValueSource(strings = {"  ", "\\t"})
void nomVide_estRefuse(String nom) {
    assertThrows(IllegalArgumentException.class, () -> new EtudiantService().creer(nom));
}

static Stream<Arguments> casAddition() {
    return Stream.of(
            Arguments.of(1, 2, 3),
            Arguments.of(-1, 1, 0),
            Arguments.of(0, 0, 0));
}

@ParameterizedTest
@MethodSource("casAddition")
void addition_cas(int a, int b, int attendu) {
    assertEquals(attendu, new Calculatrice().addition(a, b));
}
\`\`\`

\`@RepeatedTest(5)\` répète un test un nombre fixe de fois (utile pour des propriétés aléatoires contrôlées ou la concurrence), avec un compteur \`RepetitionInfo\` si besoin.

:::exam Cycle de vie et tests paramétrés
- Une **nouvelle instance** de la classe de test est créée par test (cycle de vie par défaut \`PER_METHOD\`).
- \`@BeforeAll\` et \`@AfterAll\` doivent être **\`static\`** (sauf avec \`@TestInstance(Lifecycle.PER_CLASS)\`).
- \`@BeforeEach\` s’exécute **avant chaque** test (et chaque cas paramétré) ; \`@AfterEach\` après, même si le test échoue.
- \`@Disabled\` ignore le test : il n’apparaît pas comme échec dans le rapport.
- Un test paramétré compte comme **un cas par jeu de données** dans le résumé.
- Les tests ne doivent pas dépendre de l’ordre : l’ordre n’est pas contractuel.
:::

:::piege État partagé entre tests
Si un \`static List\` est modifié dans un test sans être vidé, le test suivant peut échouer selon l’ordre d’exécution : c’est un test **interdépendant** (fragile). Initialisez dans \`@BeforeEach\` ou \`@BeforeAll\`, nettoyez dans \`@AfterEach\`/\`@AfterAll\`. Évitez les champs \`static\` mutables dans les classes de test.
:::

:::astuce Lisibilité des tests paramétrés
Utilisez \`name = "{index} : estPair({0}) → {1}"\` dans \`@ParameterizedTest\` pour que le rapport identifie immédiatement le cas fautif. Pour des données métier complexes, préférez \`@MethodSource\` avec \`Arguments.of(...)\` plutôt qu’un \`@CsvSource\` illisible.
:::
`,
      examples: [
        {
          id: 'ch9-cycle-param-demo',
          title: 'Cycle de vie et test paramétré : BeforeEach, cas multiples, résumé',
          code: `public class Main {

    static int casExecutes = 0;

    static void beforeAll() {
        System.out.println("@BeforeAll (static) : ouverture des ressources partagees");
    }

    static void afterAll() {
        System.out.println("@AfterAll (static) : " + casExecutes + " cas executes, ressources liberees");
    }

    static class Validateur {
        private int compteur;

        void beforeEach() {
            compteur = 0;
            System.out.println("  @BeforeEach : compteur remis a zero");
        }

        boolean estPair(int n) {
            compteur++;
            return n % 2 == 0;
        }

        int getCompteur() { return compteur; }
    }

    static class Cas {
        final int entree;
        final boolean attendu;

        Cas(int entree, boolean attendu) {
            this.entree = entree;
            this.attendu = attendu;
        }
    }

    public static void main(String[] args) {
        beforeAll();

        Validateur validateur = new Validateur();
        Cas[] cas = {
                new Cas(2, true),
                new Cas(3, false),
                new Cas(0, true),
                new Cas(-4, true),
                new Cas(7, false)
        };

        int reussis = 0;
        for (Cas c : cas) {
            casExecutes++;
            System.out.println("--- @ParameterizedTest estPair(" + c.entree + ", " + c.attendu + ") ---");
            validateur.beforeEach();
            boolean obtenu = validateur.estPair(c.entree);
            if (obtenu == c.attendu) {
                reussis++;
                System.out.println("  OK : estPair(" + c.entree + ") = " + obtenu
                        + " (compteur = " + validateur.getCompteur() + ")");
            } else {
                System.out.println("  ECHEC : attendu " + c.attendu + ", obtenu " + obtenu);
            }
        }

        System.out.println("@Disabled : cas estPair(Integer.MAX_VALUE) ignore (non execute)");
        System.out.println("Resume : " + reussis + "/" + cas.length + " cas reussis");
        afterAll();
    }
}
`,
          expected: `@BeforeAll (static) : ouverture des ressources partagees
--- @ParameterizedTest estPair(2, true) ---
  @BeforeEach : compteur remis a zero
  OK : estPair(2) = true (compteur = 1)
--- @ParameterizedTest estPair(3, false) ---
  @BeforeEach : compteur remis a zero
  OK : estPair(3) = false (compteur = 1)
--- @ParameterizedTest estPair(0, true) ---
  @BeforeEach : compteur remis a zero
  OK : estPair(0) = true (compteur = 1)
--- @ParameterizedTest estPair(-4, true) ---
  @BeforeEach : compteur remis a zero
  OK : estPair(-4) = true (compteur = 1)
--- @ParameterizedTest estPair(7, false) ---
  @BeforeEach : compteur remis a zero
  OK : estPair(7) = false (compteur = 1)
@Disabled : cas estPair(Integer.MAX_VALUE) ignore (non execute)
Resume : 5/5 cas reussis
@AfterAll (static) : 5 cas executes, ressources liberees
`,
          note: 'Simulation en Java pur du cycle de vie JUnit 5 : `BeforeAll` unique, `BeforeEach` avant chaque cas, tableau de cas (`CsvSource`), cas ignoré (`@Disabled`) et `AfterAll` final. Chaque cas réinitialise son état, ce qui garantit l’isolation des tests.'
        }
      ]
    },
    {
      id: 'ch9-exceptions-timeout',
      title: 'Tester les exceptions, les cas limites et les performances',
      content: `## Tester les exceptions avec \`assertThrows\`

L’exception attendue fait partie du **contrat** de la méthode. En JUnit 5, on capture l’exception pour pouvoir vérifier son **type**, son **message** et éventuellement ses champs :

\`\`\`java
@Test
void division_parZero_leveIllegalArgumentException() {
    IllegalArgumentException ex = assertThrows(
            IllegalArgumentException.class,
            () -> calc.division(10, 0));

    assertEquals("Le diviseur doit être strictement positif", ex.getMessage());
}

@Test
void division_valide_neLevePasDException() {
    assertDoesNotThrow(() -> calc.division(10, 2));
    assertEquals(5, calc.division(10, 2));
}
\`\`\`

\`assertThrows\` **échoue** si aucune exception n’est levée ou si l’exception levée n’est pas une instance du type attendu (une sous-classe convient). \`assertDoesNotThrow\` échoue si une exception (même non vérifiée) est levée.

## Timeouts et performances

| Méthode | Comportement | Usage |
|---|---|---|
| \`assertTimeout(Duration.ofMillis(200), executable)\` | Exécute le code, mesure, échoue si dépassement | Mesure fiable, sans interrompre |
| \`assertTimeoutPreemptively(Duration, executable)\` | Exécute dans un **autre thread**, interrompt (best effort) si dépassement | Protéger la suite contre un blocage |

\`\`\`java
@Test
void tri_petitTableau_estRapide() {
    int[] valeurs = IntStream.range(0, 100).map(i -> 100 - i).toArray();
    assertTimeout(Duration.ofMillis(500), () -> Tri.trier(valeurs));
}

@Test
void lecture_bloquante_neDepassePas2Secondes() {
    assertTimeoutPreemptively(Duration.ofSeconds(2), () -> service.lent());
}
\`\`\`

\`assertTimeoutPreemptively\` exécute le code dans un thread séparé : les **variables locales** modifiées dans le lambda ne sont pas visibles après l’appel, et les ressources partagées doivent être thread-safe. Préférez \`assertTimeout\` quand c’est possible.

## Cas limites : la source n°1 des bugs

Un test unitaire sérieux couvre les **bornes** et les **cas dégénérés** :

| Catégorie | Exemples |
|---|---|
| Zéro | \`0\`, \`0.0\`, \`0\` élément |
| Négatif | \`-1\`, \`-100\`, solde négatif |
| \`null\` | paramètre \`null\`, champ non initialisé |
| Vide | \`""\`, \`"   "\`, liste vide, tableau vide |
| Maximum | \`Integer.MAX_VALUE\`, \`Long.MAX_VALUE\`, taille max |
| Bornes | note \`-1\`, \`0\`, \`20\`, \`21\` ; limite incluse/exclue |
| Duplicats | doublon interdit, clé déjà présente |

\`\`\`java
@ParameterizedTest
@ValueSource(ints = {-1, 21, 100})
void note_horsBornes_estRefusee(int note) {
    assertThrows(IllegalArgumentException.class, () -> new Etudiant().setNote(note));
}

@Test
void note_null_estRefusee() {
    IllegalArgumentException ex = assertThrows(
            IllegalArgumentException.class,
            () -> service.creer(null));
    assertEquals("Le nom est obligatoire", ex.getMessage());
}
\`\`\`

## Vérifier le type avec \`assertInstanceOf\`

\`assertInstanceOf(Class<T>, Object)\` vérifie l’appartenance et retourne l’objet typé :

\`\`\`java
Throwable ex = assertThrows(ServiceException.class, () -> service.rechercher(99));
assertInstanceOf(RuntimeException.class, ex);
assertInstanceOf(EtudiantIntrouvableException.class, ex.getCause());
assertNotNull(ex.getCause());
\`\`\`

## L’anti-patron \`try/catch\` hérité de JUnit 3

\`\`\`java
// MAUVAIS : si aucune exception n'est levée, le test passe quand même
@Test
void mauvaisTest() {
    try {
        calc.division(10, 0);
    } catch (IllegalArgumentException e) {
        // on ne vérifie rien
    }
}

// CORRECT avec fail()
@Test
void testCorrect() {
    try {
        calc.division(10, 0);
        fail("division(10, 0) aurait dû lever IllegalArgumentException");
    } catch (IllegalArgumentException e) {
        assertEquals("Le diviseur doit être strictement positif", e.getMessage());
    }
}
\`\`\`

Le premier test est **vert** même si la méthode ne lève rien : c’est un **faux test**. \`assertThrows\` élimine ce piège.

## Éviter les tests instables (flaky)

Un test **flaky** réussit ou échoue selon l’environnement (charge machine, fuseau horaire, ordre d’exécution, réseau). Causes fréquentes : \`Thread.sleep\` pour attendre, dépendance à \`LocalDateTime.now()\`, \`Random\` non seedé, port réseau fixe, timeout trop serré, parallélisme mal maîtrisé. Remèdes : injecter une **horloge** (\`Clock\`), un générateur déterministe, des timeouts généreux, des attentes actives (Awaitility), désactiver le parallélisme pour ces tests.

:::exam Exceptions et timeouts
- \`assertThrows\` **retourne** l’exception levée : \`T ex = assertThrows(Type.class, () -> ...)\`.
- Sans \`assertThrows\`, un \`try/catch\` doit appeler **\`fail()\`** après l’appel si aucune exception n’est levée.
- \`assertThrows\` échoue si le code ne lève rien ou lève un type incompatible (pas une sous-classe du type attendu).
- \`assertDoesNotThrow\` vérifie l’absence de toute exception.
- \`assertTimeout\` : exécution dans le même thread ; \`assertTimeoutPreemptively\` : thread séparé et interruptible.
- Un test ne doit pas dépendre de l’**heure**, du **hasard**, du **réseau** ni de l’**ordre** des tests.
:::

:::piege Assertions après l’appel
Ne dites pas « ce code lève une exception » sans le vérifier : une méthode qui retourne silencieusement une valeur erronée ne déclenche aucun \`catch\`. De même, vérifier seulement le type sans vérifier le **message** laisse passer les mauvaises validations.
:::

:::astuce Timeouts robustes
Pour tester un algorithme, vérifiez d’abord sa **correction** sur de petits jeux, puis éventuellement un **budget d’opérations** déterministe (compteur d’étapes) plutôt qu’un chronomètre réel. Un test de performance fiable se fait avec JMH, pas avec \`System.currentTimeMillis()\` dans un test unitaire.
:::
`,
      examples: [
        {
          id: 'ch9-exceptions-demo',
          title: 'Assertions d’exceptions et budget d’étapes (timeout déterministe)',
          code: `public class Main {

    interface Executable {
        void executer() throws Exception;
    }

    static class AssertionException extends RuntimeException {
        AssertionException(String message) { super(message); }
    }

    static class BudgetDepasseException extends RuntimeException {
        BudgetDepasseException(String message) { super(message); }
    }

    static class Assertions {
        static <T extends Throwable> T assertThrows(Class<T> type, Executable action) {
            try {
                action.executer();
            } catch (Throwable t) {
                if (type.isInstance(t)) return type.cast(t);
                throw new AssertionException("type attendu " + type.getSimpleName()
                        + " mais " + t.getClass().getSimpleName());
            }
            throw new AssertionException("aucune exception levee (attendu " + type.getSimpleName() + ")");
        }

        static void assertDoesNotThrow(Executable action) {
            try {
                action.executer();
            } catch (Throwable t) {
                throw new AssertionException("exception inattendue : " + t);
            }
        }

        static void assertEquals(Object attendu, Object obtenu) {
            if (!attendu.equals(obtenu)) {
                throw new AssertionException("attendu " + attendu + " mais obtenu " + obtenu);
            }
        }

        static void assertInstanceOf(Class<?> type, Object valeur) {
            if (!type.isInstance(valeur)) {
                throw new AssertionException("attendu une instance de " + type.getSimpleName());
            }
        }
    }

    static class Service {
        static int diviser(int a, int b) {
            if (b <= 0) throw new IllegalArgumentException("Le diviseur doit etre strictement positif");
            return a / b;
        }

        // Simulation de assertTimeout : budget d'etapes, pas d'horloge reelle
        static int sommeAvecBudget(int n, int budget) {
            if (n < 0) throw new IllegalArgumentException("n doit etre positif");
            int somme = 0;
            int etapes = 0;
            for (int i = 1; i <= n; i++) {
                somme += i;
                etapes++;
                if (etapes > budget) {
                    throw new BudgetDepasseException("Budget de " + budget + " etapes depasse a l'etape " + etapes);
                }
            }
            return somme;
        }
    }

    public static void main(String[] args) {
        int reussis = 0;
        int total = 0;

        total++;
        try {
            IllegalArgumentException e = Assertions.assertThrows(
                    IllegalArgumentException.class, () -> Service.diviser(10, 0));
            Assertions.assertEquals("Le diviseur doit etre strictement positif", e.getMessage());
            reussis++;
            System.out.println("[TEST] division par zero -> IllegalArgumentException : \\"" + e.getMessage() + "\\"");
        } catch (AssertionException e) {
            System.out.println("[ECHEC] division par zero : " + e.getMessage());
        }

        total++;
        try {
            Assertions.assertDoesNotThrow(() -> Service.diviser(10, 2));
            reussis++;
            System.out.println("[TEST] division(10, 2) ne leve pas d'exception : OK");
        } catch (AssertionException e) {
            System.out.println("[ECHEC] division(10, 2) : " + e.getMessage());
        }

        total++;
        try {
            Assertions.assertEquals(55, Service.sommeAvecBudget(10, 100));
            reussis++;
            System.out.println("[TEST] budget 100 etapes pour n=10 : OK (resultat 55)");
        } catch (AssertionException e) {
            System.out.println("[ECHEC] budget : " + e.getMessage());
        }

        total++;
        try {
            BudgetDepasseException e = Assertions.assertThrows(
                    BudgetDepasseException.class, () -> Service.sommeAvecBudget(1000, 500));
            Assertions.assertInstanceOf(BudgetDepasseException.class, e);
            reussis++;
            System.out.println("[TEST] budget depasse (1000 > 500) : " + e.getMessage());
        } catch (AssertionException e) {
            System.out.println("[ECHEC] budget depasse : " + e.getMessage());
        }

        total++;
        try {
            IllegalArgumentException e = Assertions.assertThrows(
                    IllegalArgumentException.class, () -> Service.sommeAvecBudget(-1, 10));
            Assertions.assertEquals("n doit etre positif", e.getMessage());
            reussis++;
            System.out.println("[TEST] cas limite n=-1 rejete : \\"" + e.getMessage() + "\\"");
        } catch (AssertionException e) {
            System.out.println("[ECHEC] cas limite n=-1 : " + e.getMessage());
        }

        System.out.println("Resume : " + reussis + "/" + total + " tests reussis");
    }
}
`,
          expected: `[TEST] division par zero -> IllegalArgumentException : "Le diviseur doit etre strictement positif"
[TEST] division(10, 2) ne leve pas d'exception : OK
[TEST] budget 100 etapes pour n=10 : OK (resultat 55)
[TEST] budget depasse (1000 > 500) : Budget de 500 etapes depasse a l'etape 501
[TEST] cas limite n=-1 rejete : "n doit etre positif"
Resume : 5/5 tests reussis
`,
          note: 'Simulation en Java pur de `assertThrows`, `assertDoesNotThrow` et `assertInstanceOf`. Le « timeout » est simulé par un **budget d’étapes** dans `sommeAvecBudget` : `n=1000` avec un budget de 500 lève `BudgetDepasseException`. On évite ainsi tout test fragile dépendant de l’horloge réelle.'
        }
      ]
    },
    {
      id: 'ch9-mockito',
      title: 'Isolation et Mockito : mocks, stubs, spies et vérification',
      content: `## Pourquoi isoler ? La famille des doublures

Un test **unitaire** ne doit pas dépendre d’une base de données, d’un service HTTP ou du système de fichiers : lent, instable, difficile à préparer. On remplace les dépendances par des **doublures de test** (*test doubles*) injectées dans la classe testée (constructeur ou setter).

| Doublure | Rôle | Comportement |
|---|---|---|
| **Dummy** | Comble un paramètre | Jamais utilisé |
| **Stub** | Fournit des réponses prédéfinies | \`quand(…).alorsRetourne(…)\` |
| **Spy** | Enveloppe un objet **réel** | Comportement réel + espionnage |
| **Mock** | Objet simulé + **vérification** des interactions | Répond et enregistre les appels |
| **Fake** | Implémentation simplifiée fonctionnelle | Ex. dépôt en mémoire (\`Map\`) |

## Mockito : dépendances Maven

\`\`\`xml
<dependency>
    <groupId>org.mockito</groupId>
    <artifactId>mockito-core</artifactId>
    <version>5.11.0</version>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.mockito</groupId>
    <artifactId>mockito-junit-jupiter</artifactId>
    <version>5.11.0</version>
    <scope>test</scope>
</dependency>
\`\`\`

## Stubber : \`mock\`, \`when\`, \`thenReturn\`

\`\`\`java
import static org.mockito.Mockito.*;

@Test
void rechercher_etudiantExistant_retourneLEtudiant() {
    EtudiantRepository depot = mock(EtudiantRepository.class);
    Etudiant amina = new Etudiant(1, "Amina", 17.5);

    when(depot.findById(1)).thenReturn(amina);

    EtudiantService service = new EtudiantService(depot);
    Etudiant resultat = service.rechercher(1);

    assertEquals("Amina", resultat.getNom());
    verify(depot, times(1)).findById(1);   // vérifie l'interaction
}
\`\`\`

| Stubbing | Effet |
|---|---|
| \`when(m.appel()).thenReturn(valeur)\` | Retourne \`valeur\` |
| \`when(m.appel()).thenThrow(new RepositoryException("…"))\` | Lève une exception |
| \`when(m.appel()).thenAnswer(inv -> …)\` | Calcule la réponse dynamiquement |
| \`when(m.appel()).thenReturn(v1, v2)\` | Réponses successives |
| \`doThrow(…).when(m).voidMethod()\` | Pour les méthodes \`void\` |
| \`when(m.appel()).thenCallRealMethod()\` | Appelle la vraie méthode |

## Vérifier les interactions

\`\`\`java
verify(depot).findById(1);                    // exactement 1 fois (times(1) implicite)
verify(depot, never()).save(any());           // jamais appelé
verify(depot, atLeastOnce()).findById(anyInt());
verify(depot, times(2)).save(any(Etudiant.class));
verifyNoMoreInteractions(depot);              // aucune autre interaction

ArgumentCaptor<Etudiant> captor = ArgumentCaptor.forClass(Etudiant.class);
verify(depot).save(captor.capture());
assertEquals("Omar", captor.getValue().getNom());

InOrder ordre = inOrder(rechercherMock, sauvegardeMock);
ordre.verify(rechercherMock).executer();
ordre.verify(sauvegardeMock).journaliser();
\`\`\`

Les **matchers** (\`any()\`, \`eq()\`, \`anyInt()\`, \`anyString()\`, \`argThat(...)\`) doivent être utilisés pour **tous** les arguments d’un appel : \`verify(depot).findById(eq(1))\` ou \`verify(depot).findById(1)\`, mais pas \`verify(depot).enregistrer(eq(1), "Omar")\` (mélange interdit : \`InvalidUseOfMatchersException\`).

## Annotations Mockito et JUnit 5

\`\`\`java
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class EtudiantServiceTest {

    @Mock
    private EtudiantRepository depot;

    @Mock
    private NotificationService notification;

    @InjectMocks
    private EtudiantService service;
}
\`\`\`

- \`@Mock\` crée un mock et l’injecte dans JUnit 5 via \`MockitoExtension\`.
- \`@InjectMocks\` instancie la classe testée et injecte les mocks (constructeur, puis champs).
- \`@Spy\` enveloppe une **vraie** instance : \`List<String> liste = spy(new ArrayList<>());\` — les méthodes non stubées s’exécutent réellement.
- L’extension active la **strictness** par défaut : un stub inutilisé déclenche \`UnnecessaryStubbingException\` (bonne pratique : pas de stubbing mort).

## Pièges et bonnes pratiques

- **Ne mockez pas les objets de valeur** (\`Etudiant\`, \`String\`, \`List\`, \`BigDecimal\`) : utilisez de vraies instances, plus simples et plus fiables.
- Mockez les **dépendances aux frontières** : dépôts, clients HTTP, horloge, générateur d’identifiants, service de mail. Pas la logique métier interne.
- Un mock **rigide** (vérifier chaque appel interne) rend le test fragile au refactoring : vérifiez les **effets utiles** (résultat, sauvegarde) plutôt que le détail d’implémentation.
- Pour les méthodes \`static\`, Mockito 5 propose \`mockStatic\` (\`mockStatic(Util.class)\` avec \`MockedStatic\`) — à réserver aux code hérités non refactorables.
- Les classes \`final\` sont mockables par défaut avec le *mock maker* inline de Mockito 5.

:::exam Mockito
- \`mock(Classe.class)\` crée un mock ; les méthodes non stubées renvoient \`null\`, \`0\`, \`false\`, liste vide.
- \`when(...).thenReturn(...)\` définit un **stub** ; \`verify(...)\` vérifie un **comportement**.
- \`verify(depot, never()).save(any())\` : la méthode n’a jamais été appelée.
- \`ArgumentCaptor\` capture l’argument réel pour l’inspecter après l’appel.
- \`@ExtendWith(MockitoExtension.class)\` + \`@Mock\` + \`@InjectMocks\` : intégration JUnit 5.
- \`spy(objet)\` : vraie méthode par défaut, comportement modifiable au cas par cas.
:::

:::piege Vérifier trop ou trop peu
\`verifyNoMoreInteractions\` sur un objet très sollicité rend les tests cassants dès qu’un appel interne change : à utiliser avec parcimonie. À l’inverse, un test qui stubbe une méthode mais ne vérifie que le retour peut laisser passer une **écriture manquante** : vérifiez aussi les **effets de bord** importants (\`save\` appelé avec le bon objet).
:::

:::astuce Préférer les fakes
Pour un dépôt, un **fake en mémoire** (\`Map<Integer, Etudiant>\`) couvre plusieurs tests sans configurer chaque appel, attrape les erreurs d’état et reste rapide. Réservez Mockito aux interactions à vérifier (envoi de mail, appel distant) ou aux erreurs difficiles à provoquer (\`thenThrow\`).
:::
`,
      examples: [
        {
          id: 'ch9-mockito-demo',
          title: 'Service testé avec un fake de dépôt : chemins succès et panne',
          code: `import java.util.LinkedHashMap;
import java.util.Map;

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

        public String toString() { return nom + " (" + note + ")"; }
    }

    static class RepositoryException extends RuntimeException {
        RepositoryException(String message) { super(message); }
    }

    static class ServiceException extends RuntimeException {
        ServiceException(String message, Throwable cause) { super(message, cause); }
    }

    static class EtudiantIntrouvableException extends RuntimeException {
        EtudiantIntrouvableException(String message) { super(message); }
    }

    interface EtudiantRepository {
        Etudiant findById(int id) throws RepositoryException;
        void save(Etudiant e) throws RepositoryException;
    }

    // Faux depot (fake) : implementation en memoire + compteurs d'appels
    static class FakeRepository implements EtudiantRepository {
        final Map<Integer, Etudiant> donnees = new LinkedHashMap<>();
        int findByIdCalls = 0;
        int saveCalls = 0;
        boolean panne = false;

        void ajouter(Etudiant e) { donnees.put(e.id, e); }

        public Etudiant findById(int id) {
            findByIdCalls++;
            if (panne) throw new RepositoryException("connexion perdue");
            return donnees.get(id);
        }

        public void save(Etudiant e) {
            saveCalls++;
            if (panne) throw new RepositoryException("connexion perdue");
            donnees.put(e.id, e);
        }
    }

    static class EtudiantService {
        private final EtudiantRepository depot;

        EtudiantService(EtudiantRepository depot) { this.depot = depot; }

        Etudiant rechercher(int id) {
            Etudiant e;
            try {
                e = depot.findById(id);
            } catch (RepositoryException ex) {
                throw new ServiceException("Depot indisponible", ex);
            }
            if (e == null) throw new EtudiantIntrouvableException("Aucun etudiant avec l'id " + id);
            return e;
        }

        void inscrire(Etudiant e) {
            try {
                depot.save(e);
            } catch (RepositoryException ex) {
                throw new ServiceException("Depot indisponible", ex);
            }
        }
    }

    static int reussis = 0;
    static int total = 0;

    static void test(String nom, Runnable corps) {
        total++;
        try {
            corps.run();
            reussis++;
            System.out.println("[TEST] " + nom + " : OK");
        } catch (Throwable t) {
            System.out.println("[ECHEC] " + nom + " : " + t);
        }
    }

    static void verifier(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    public static void main(String[] args) {
        FakeRepository depot = new FakeRepository();
        depot.ajouter(new Etudiant(1, "Amina", 17.5));
        EtudiantService service = new EtudiantService(depot);

        test("rechercher(1) renvoie Amina", () -> {
            Etudiant e = service.rechercher(1);
            verifier(e.nom.equals("Amina"), "nom inattendu : " + e.nom);
            verifier(e.note == 17.5, "note inattendue : " + e.note);
        });

        test("rechercher(1) appelle findById une seule fois", () -> {
            depot.findByIdCalls = 0;
            service.rechercher(1);
            verifier(depot.findByIdCalls == 1, "findById appele " + depot.findByIdCalls + " fois");
        });

        test("rechercher(99) leve EtudiantIntrouvableException", () -> {
            try {
                service.rechercher(99);
                throw new AssertionError("aucune exception levee");
            } catch (EtudiantIntrouvableException e) {
                verifier(e.getMessage().contains("99"), "message sans l'id : " + e.getMessage());
            }
        });

        test("panne du depot -> ServiceException(\\"Depot indisponible\\")", () -> {
            depot.panne = true;
            try {
                service.rechercher(1);
                throw new AssertionError("aucune exception levee");
            } catch (ServiceException e) {
                verifier("Depot indisponible".equals(e.getMessage()), "message : " + e.getMessage());
                verifier(e.getCause() instanceof RepositoryException, "cause absente");
            } finally {
                depot.panne = false;
            }
        });

        test("inscrire sauvegarde et appelle save une fois", () -> {
            depot.saveCalls = 0;
            service.inscrire(new Etudiant(2, "Omar", 12.0));
            verifier(depot.saveCalls == 1, "save appele " + depot.saveCalls + " fois");
            verifier(depot.donnees.get(2).nom.equals("Omar"), "etudiant absent du depot");
        });

        System.out.println("Resume : " + reussis + "/" + total + " tests reussis");
        System.out.println("Le vrai test utiliserait Mockito : when(depot.findById(1)).thenReturn(amina)");
    }
}
`,
          expected: `[TEST] rechercher(1) renvoie Amina : OK
[TEST] rechercher(1) appelle findById une seule fois : OK
[TEST] rechercher(99) leve EtudiantIntrouvableException : OK
[TEST] panne du depot -> ServiceException("Depot indisponible") : OK
[TEST] inscrire sauvegarde et appelle save une fois : OK
Resume : 5/5 tests reussis
Le vrai test utiliserait Mockito : when(depot.findById(1)).thenReturn(amina)
`,
          note: 'Simulation en Java pur de l’isolation d’un service : `FakeRepository` implémente `EtudiantRepository` en mémoire et compte ses appels (`findByIdCalls`, `saveCalls`), comme le feraient `verify(...)` et `when(...).thenReturn(...)` avec Mockito. Les cinq tests couvrent le cas nominal, l’id inconnu, la panne du dépôt et l’inscription.'
        }
      ]
    },
    {
      id: 'ch9-tdd-qualite',
      title: 'TDD, couverture de code et qualité logicielle',
      content: `## Le cycle TDD en détail

Le **TDD** alterne trois phases courtes (quelques minutes) :

| Phase | Action | Critère de sortie |
|---|---|---|
| **Red** | Écrire un test qui décrit un comportement manquant | Le test **échoue** pour la bonne raison |
| **Green** | Écrire le code **minimal** qui fait passer le test | Tous les tests passent |
| **Refactor** | Supprimer les duplications, clarifier les noms | Les tests restent verts |

Le test échoue d’abord : cela prouve qu’il **teste réellement** quelque chose et qu’il détectera la régression. Le code minimal évite la sur-conception. Le refactoring se fait sous la protection des tests.

\`\`\`diagram
Boucle TDD :
   test rouge ──▶ code simple ──▶ test vert ──▶ refactor ──┐
        ▲                                                  │
        └──────────── nouveau comportement ◀───────────────┘
\`\`\`

## Les principes FIRST

| Lettre | Principe | Signification |
|---|---|---|
| **F** | Fast | Rapide (ms) : on exécute toute la suite des centaines de fois par jour |
| **I** | Isolated | Indépendant : aucun ordre, aucune donnée partagée entre tests |
| **R** | Repeatable | Reproductible partout, à tout moment (pas de réseau, d’heure courante) |
| **S** | Self-validating | Résultat binaire : vert ou rouge, sans lecture humaine |
| **T** | Timely | Écrit au bon moment, avant/avec le code (TDD) |

## Couverture de code : ce que ça mesure

La **couverture** indique le pourcentage de code exécuté par les tests. Plusieurs métriques :

| Métrique | Mesure | Force |
|---|---|---|
| Lignes / instructions | Instructions réellement exécutées | Simple, compréhensible |
| Branches | Chaque \`if\`, \`switch\`, \`?:\` a-t-il pris ses deux chemins ? | Détecte les conditions non testées |
| Conditions | Chaque sous-expression booléenne évaluée aux deux valeurs | Plus fine |
| Mutations | Le test détecte-t-il un code volontairement modifié ? | La plus exigeante |

Avec **JaCoCo**, on configure le plugin dans le \`pom.xml\` :

\`\`\`xml
<plugin>
    <groupId>org.jacoco</groupId>
    <artifactId>jacoco-maven-plugin</artifactId>
    <version>0.8.12</version>
    <executions>
        <execution>
            <id>prepare-agent</id>
            <goals><goal>prepare-agent</goal></goals>
        </execution>
        <execution>
            <id>report</id>
            <phase>verify</phase>
            <goals><goal>report</goal></goals>
        </execution>
        <execution>
            <id>check</id>
            <goals><goal>check</goal></goals>
            <configuration>
                <rules>
                    <rule>
                        <element>BUNDLE</element>
                        <limits>
                            <limit>
                                <counter>LINE</counter>
                                <value>COVEREDRATIO</value>
                                <minimum>0.80</minimum>
                            </limit>
                            <limit>
                                <counter>BRANCH</counter>
                                <value>COVEREDRATIO</value>
                                <minimum>0.70</minimum>
                            </limit>
                        </limits>
                    </rule>
                </rules>
            </configuration>
        </execution>
    </executions>
</plugin>
\`\`\`

Le rapport est généré dans \`target/site/jacoco/index.html\` (et \`jacoco.xml\` pour SonarQube). Le goal \`check\` fait échouer le build si la couverture descend sous le seuil.

## Couverture ≠ qualité

Une couverture de 100 % peut cacher des tests **sans assertions** ou qui ne vérifient qu’une partie du résultat :

\`\`\`java
// Couvre la méthode… mais ne vérifie rien d'utile
@Test
void convertir_100PourcentSansAssertion() {
    FizzBuzz.convertir(15);
}
\`\`\`

À l’inverse, un code avec beaucoup de branches défensives difficilement testables peut avoir une couverture de 75 % tout en étant solide. La couverture est un **indicateur**, pas un objectif : elle montre le code **non exécuté**, jamais la pertinence des vérifications.

## Bonnes pratiques d’écriture

- **Un comportement par test** (un seul Act/Assert logique).
- **Nom explicite** : \`retirer_soldeInsuffisant_leveSoldeInsuffisantException\`.
- **AAA** : Arrange, Act, Assert — visuellement séparés.
- **Données lisibles** : constantes nommées, constructeurs de données de test (\`unEtudiant().avecNote(15).build()\`).
- **Pas de logique** (boucles, \`if\`) dans les tests : des données, pas un programme.
- **Tests rapides et déterministes** : pas de \`Thread.sleep\`, pas de \`Random\` non seedé.
- **Un test = une raison d’échouer** : en cas de rouge, on sait immédiatement quoi corriger.

## Intégration continue, qualité et dette technique

À chaque *push*, la CI exécute : compilation, tests unitaires, tests d’intégration, analyse statique (**Checkstyle** pour le style, **PMD** pour les anti-patrons, **SpotBugs** pour les bugs), couverture (**JaCoCo**) et **SonarQube** pour la dette technique et les *quality gates*. Un build rouge bloque la fusion.

La **dette technique** est le coût futur des raccourcis pris aujourd’hui (code dupliqué, absence de tests, noms flous). Les tests et l’analyse statique la rendent **visible** et permettent de la rembourser par petits refactorings réguliers.

:::exam TDD et qualité
- Cycle TDD : **Red – Green – Refactor** ; écrire le test **avant** le code.
- FIRST : Fast, Isolated, Repeatable, Self-validating, Timely.
- La couverture mesure le code **exécuté**, pas le code **vérifié** ; couverture 100 % ≠ absence de bugs.
- JaCoCo : \`prepare-agent\` (instrumentation), \`report\` (HTML/XML), \`check\` (seuils bloquants).
- Les *quality gates* (tests verts, couverture minimale, zéro vulnérabilité critique) bloquent la livraison.
- Checkstyle/PMD/SpotBugs/SonarQube = analyse statique et qualité ; ils complètent les tests, ne les remplacent pas.
:::

:::piege Tester l’implémentation
Un test qui vérifie des appels internes (\`verify\` sur chaque étape) ou des détails privés devient rouge au moindre refactoring, même si le comportement est identique. Testez le **comportement observable** : valeur de retour, exception, état public, effet de bord métier.
:::

:::astuce Le refactoring est une étape à part entière
Après un cycle vert, prenez deux minutes pour supprimer une duplication ou clarifier un nom. C’est le moment le moins risqué : les tests viennent de prouver que le comportement est correct et ils vous préviendront immédiatement en cas de régression.
:::
`,
      examples: [
        {
          id: 'ch9-tdd-demo',
          title: 'Kata FizzBuzz en TDD : rouge, vert et couverture de branches',
          code: `import java.util.Set;
import java.util.TreeSet;

public class Main {

    static class FizzBuzzV1 {
        static final Set<String> branches = new TreeSet<>();

        static String convertir(int n) {
            if (n % 3 == 0) { branches.add("n%3==0"); return "Fizz"; }
            if (n % 5 == 0) { branches.add("n%5==0"); return "Buzz"; }
            branches.add("sinon");
            return String.valueOf(n);
        }
    }

    static class FizzBuzzV2 {
        static final Set<String> branches = new TreeSet<>();

        static String convertir(int n) {
            if (n % 15 == 0) { branches.add("n%15==0"); return "FizzBuzz"; }
            if (n % 3 == 0) { branches.add("n%3==0"); return "Fizz"; }
            if (n % 5 == 0) { branches.add("n%5==0"); return "Buzz"; }
            branches.add("sinon");
            return String.valueOf(n);
        }
    }

    static final Set<String> TOUTES = new TreeSet<>(Set.of("n%15==0", "n%3==0", "n%5==0", "sinon"));

    interface Fizz {
        String convertir(int n);
        Set<String> branches();
    }

    static void executer(String etape, Fizz impl, int[] entrees, String[] attendus) {
        System.out.println("=== " + etape + " ===");
        int ok = 0;
        for (int i = 0; i < entrees.length; i++) {
            String obtenu = impl.convertir(entrees[i]);
            if (obtenu.equals(attendus[i])) {
                ok++;
                System.out.println("[OK]    fizzbuzz(" + entrees[i] + ") = \\"" + obtenu + "\\"");
            } else {
                System.out.println("[ECHEC] fizzbuzz(" + entrees[i] + ") : attendu \\"" + attendus[i]
                        + "\\", obtenu \\"" + obtenu + "\\"");
            }
        }
        Set<String> manquantes = new TreeSet<>(TOUTES);
        manquantes.removeAll(impl.branches());
        int couvertes = TOUTES.size() - manquantes.size();
        int pourcentage = couvertes * 100 / TOUTES.size();
        System.out.println("Tests : " + ok + "/" + entrees.length
                + " | branches : " + couvertes + "/" + TOUTES.size() + " (" + pourcentage + " %)");
        if (!manquantes.isEmpty()) System.out.println("Branche(s) non couverte(s) : " + manquantes);
        System.out.println();
    }

    public static void main(String[] args) {
        int[] entrees = {1, 3, 5, 15, 30};
        String[] attendus = {"1", "Fizz", "Buzz", "FizzBuzz", "FizzBuzz"};

        executer("Etape 1 : ROUGE — premiere implementation (bug sur les multiples de 15)",
                new Fizz() {
                    public String convertir(int n) { return FizzBuzzV1.convertir(n); }
                    public Set<String> branches() { return FizzBuzzV1.branches; }
                }, entrees, attendus);

        executer("Etape 2 : VERT — correction minimale (branche n%15==0 en premier)",
                new Fizz() {
                    public String convertir(int n) { return FizzBuzzV2.convertir(n); }
                    public Set<String> branches() { return FizzBuzzV2.branches; }
                }, entrees, attendus);

        System.out.println("Cycle TDD : test rouge -> code minimal -> refactor, puis on recommence.");
        System.out.println("Couverture de branches = 100 %, mais elle ne prouve pas l'absence de bugs : les assertions comptent.");
    }
}
`,
          expected: `=== Etape 1 : ROUGE — premiere implementation (bug sur les multiples de 15) ===
[OK]    fizzbuzz(1) = "1"
[OK]    fizzbuzz(3) = "Fizz"
[OK]    fizzbuzz(5) = "Buzz"
[ECHEC] fizzbuzz(15) : attendu "FizzBuzz", obtenu "Fizz"
[ECHEC] fizzbuzz(30) : attendu "FizzBuzz", obtenu "Fizz"
Tests : 3/5 | branches : 3/4 (75 %)
Branche(s) non couverte(s) : [n%15==0]

=== Etape 2 : VERT — correction minimale (branche n%15==0 en premier) ===
[OK]    fizzbuzz(1) = "1"
[OK]    fizzbuzz(3) = "Fizz"
[OK]    fizzbuzz(5) = "Buzz"
[OK]    fizzbuzz(15) = "FizzBuzz"
[OK]    fizzbuzz(30) = "FizzBuzz"
Tests : 5/5 | branches : 4/4 (100 %)

Cycle TDD : test rouge -> code minimal -> refactor, puis on recommence.
Couverture de branches = 100 %, mais elle ne prouve pas l'absence de bugs : les assertions comptent.
`,
          note: 'Simulation d’un cycle TDD en Java pur : la version 1 (sans branche `n%15==0`) échoue sur 15 et 30 et ne couvre que `3/4` branches ; la version 2 corrigée passe `5/5` et couvre `4/4` branches (100 %). Une instrumentation légère (`branches.add(...)`) joue le rôle du rapport JaCoCo.'
        }
      ]
    }
  ]
});
