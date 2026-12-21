window.JAVA_ACADEMY_CHAPTERS = window.JAVA_ACADEMY_CHAPTERS || [];
window.JAVA_ACADEMY_CHAPTERS.push({
  id: 'ch6',
  number: 6,
  title: 'Programmation Concurrente et Threads',
  duration: '4 h 00',
  description: 'Comprendre et maîtriser l’exécution multi-thread : création de threads, cycle de vie, synchronisation, coopération, pools d’exécution et classes concurrentes de java.util.concurrent, sans oublier de prévenir les interblocages.',
  topics: [
    {
      id: 'ch6-threads',
      title: 'Threads et Runnable : créer et lancer des threads',
      content: `## Processus et thread : deux niveaux de concurrence

- **Processus** : programme en cours d’exécution, avec son propre espace mémoire (tas, code, données), alloué par le système d’exploitation. Deux processus ne partagent pas leurs variables (communication par IPC, fichiers, sockets).
- **Thread** (fil d’exécution) : unité d’exécution **à l’intérieur d’un processus**. Un processus Java démarre avec un thread principal (\`main\`) et peut en créer d’autres.

\`\`\`diagram
┌──────────────────── Processus JVM ────────────────────┐
│  Tas (heap) PARTAGÉ : tous les objets, String pool... │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐           │
│  │ Thread 1 │   │ Thread 2 │   │ Thread 3 │  ...      │
│  │ Pile     │   │ Pile     │   │ Pile     │           │
│  │ (stack)  │   │ (stack)  │   │ (stack)  │           │
│  │ propre   │   │ propre   │   │ propre   │           │
│  └──────────┘   └──────────┘   └──────────┘           │
└────────────────────────────────────────────────────────┘
\`\`\`

| Élément | Processus | Thread |
|---|---|---|
| Espace mémoire | Isolé | **Partagé** au sein du processus (tas, objets) |
| Pile d’exécution | Propre | **Propre à chaque thread** (variables locales, appels) |
| Coût de création | Élevé (nouveau contexte OS) | Faible (mais non nul) |
| Communication | IPC, sockets, fichiers | Accès direct aux **mêmes objets** |
| Risques | Isolation | **Conditions de course**, interblocages |

:::definition Thread
Un **thread** est une séquence d’instructions exécutée de façon indépendante par la JVM. Chaque thread possède son propre **program counter** et sa propre **pile d’appels**, mais partage le **tas** et les variables d’instance/statiques avec les autres threads du même processus.
:::

Conséquence majeure : deux threads qui accèdent au **même objet mutable** peuvent s’écraser mutuellement (c’est l’objet de la synchronisation). En revanche, les variables **locales** à une méthode sont propres à chaque thread.

## Deux façons de définir une tâche

### 1. Hériter de \`Thread\`

\`\`\`java
class MonThread extends Thread {
    @Override
    public void run() {           // la tâche exécutée par le thread
        System.out.println("Exécuté par " + getName());
    }
}
MonThread t = new MonThread();
t.setName("ouvrier-1");
t.start();                        // démarre un NOUVEAU thread
\`\`\`

### 2. Implémenter \`Runnable\` (recommandé) ou une expression lambda

\`\`\`java
Runnable tache = () -> System.out.println("Exécuté par " + Thread.currentThread().getName());
Thread t = new Thread(tache, "ouvrier-2"); // nom passé au constructeur
t.start();
\`\`\`

| Critère | \`extends Thread\` | \`implements Runnable\` / lambda |
|---|---|---|
| Héritage | Utilise le seul héritage disponible | **Libre** d’hériter d’une autre classe |
| Séparation tâche / exécution | Mélangée | **Séparée** (la tâche est réutilisable) |
| Compatibilité API modernes | Limitée | **Compatible** avec \`ExecutorService\`, \`CompletableFuture\` |
| Style moderne | Verbeux | **Lambda** concis |

En pratique, on **implémente \`Runnable\`** (ou \`Callable\`) et on confie l’exécution à un \`Thread\` ou à un pool.

## \`start()\` ou \`run()\` : ne pas confondre

| Appel | Effet |
|---|---|
| \`t.start()\` | Demande à la JVM de créer un **nouveau thread** qui exécutera \`run()\`. \`start()\` rend la main immédiatement. |
| \`t.run()\` | **Appel de méthode ordinaire** dans le thread courant : aucun nouveau thread ! |

:::piege Deux pièges classiques
- Appeler \`run()\` au lieu de \`start()\` : le code s’exécute séquentiellement dans \`main\`, il n’y a aucune concurrence. Le thread \`t\` reste à l’état \`NEW\`.
- Appeler \`start()\` **deux fois** sur le même objet \`Thread\` lève \`IllegalThreadStateException\` : un thread ne peut être démarré qu’**une seule fois**. Pour relancer la même tâche, créez un nouvel objet \`Thread\` avec le même \`Runnable\`.
:::

## Thread courant, nommage, ordonnancement

- \`Thread.currentThread()\` renvoie l’objet \`Thread\` en cours d’exécution : utile pour \`getName()\`, \`getId()\`, \`isAlive()\`, \`getState()\`.
- Le thread principal s’appelle \`"main"\`. Sans nom explicite, les threads s’appellent \`Thread-0\`, \`Thread-1\`… d’où l’importance de **nommer** ses threads (journaux, \`jstack\`, débogage).
- L’ordonnanceur choisit quel thread s’exécute : l’ordre d’exécution et le nombre d’instructions réalisées avant un changement de contexte sont **non déterministes**. Un programme correct ne doit **jamais** dépendre de l’ordre d’exécution de threads concurrents.

\`\`\`java
public class Main {
    public static void main(String[] args) throws InterruptedException {
        Thread t = new Thread(() -> System.out.println("Dans " + Thread.currentThread().getName()));
        t.setName("calculateur");   // ou new Thread(tache, "calculateur")
        t.start();
        t.join();                   // attend la fin de t
        System.out.println("Retour dans " + Thread.currentThread().getName());
    }
}
\`\`\`

## Démonstration : calcul parallèle et jointure

\`join()\` bloque le thread appelant jusqu’à la fin du thread cible : c’est le moyen standard de **récupérer des résultats** avant de les afficher. Le programme ci-dessous découpe \`1..200\` en deux moitiés, chaque thread additionne sa plage, puis \`main\` affiche les totaux dans un ordre fixe.

:::astuce Déterminisme
Ne faites pas imprimer le résultat par les threads si leur ordre d’arrivée n’a pas d’importance : stockez les résultats dans des champs dédiés, attendez avec \`join()\`, puis affichez dans \`main\`. La sortie devient reproductible.
:::

:::exam À retenir
- Un thread = pile propre + accès partagé au tas. \`main\` est lui-même un thread (\`"main"\`).
- \`start()\` crée le thread ; \`run()\` exécute la méthode dans le thread courant.
- \`extends Thread\` vs \`implements Runnable\` : préférer \`Runnable\`/lambda (séparation tâche/exécution, héritage libre, compatible pools).
- JDK 21 introduit les **threads virtuels** (\`Thread.ofVirtual()\`, \`Executors.newVirtualThreadPerTaskExecutor()\`) : légers et nombreux, adaptés aux charges **I/O-bound**. Le modèle \`Runnable\` et l’API \`Thread\` restent identiques. Les threads classiques sont dits *plateformes*.
:::`,
      examples: [
        {
          id: 'ch6-threads-demo',
          title: 'Deux threads de calcul, jointure et résultats ordonnés',
          code: `public class Main {
    static class SommePartielle extends Thread {
        private final int debut;
        private final int fin;
        private long somme;

        SommePartielle(String nom, int debut, int fin) {
            super(nom);
            this.debut = debut;
            this.fin = fin;
        }

        @Override
        public void run() {
            long total = 0;
            for (int i = debut; i <= fin; i++) {
                total += i;
            }
            somme = total;
        }

        long getSomme() { return somme; }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("Thread principal : " + Thread.currentThread().getName());

        SommePartielle t1 = new SommePartielle("ouvrier-1", 1, 100);
        SommePartielle t2 = new SommePartielle("ouvrier-2", 101, 200);
        t1.start();
        t2.start();
        t1.join();
        t2.join();

        System.out.println("Somme 1..100   = " + t1.getSomme());
        System.out.println("Somme 101..200 = " + t2.getSomme());
        System.out.println("Total          = " + (t1.getSomme() + t2.getSomme()));

        Runnable tache = () -> System.out.println("Runnable exécuté par " + Thread.currentThread().getName());
        Thread t3 = new Thread(tache, "lambda-thread");
        t3.start();
        t3.join();
    }
}
`,
          expected: `Thread principal : main
Somme 1..100   = 5050
Somme 101..200 = 15050
Total          = 20100
Runnable exécuté par lambda-thread
`,
          note: 'Les threads écrivent leur total dans un champ privé, puis `main` appelle `join()` : la relation *happens-before* du `join` garantit que les valeurs sont visibles. Aucun ordre d’exécution concurrent n’est affiché, la sortie est donc reproductible.'
        }
      ]
    },
    {
      id: 'ch6-cycle-vie',
      title: 'Cycle de vie d’un thread : états, sleep, join et interruption',
      content: `## Les six états d’un thread

\`Thread.State\` est une énumération de **6 états**, obtenue via \`t.getState()\` :

\`\`\`diagram
                    start()
        NEW ───────────────────▶ RUNNABLE ◀──────────────────┐
                                  │    ▲                     │
              attend un verrou    │    │ verrou obtenu       │ réveil / notify /
              (synchronized)      ▼    │                     │ notifyAll / délai écoulé
                                BLOCKED┘                     │
                                  │                          │
              sleep(ms) / wait(ms)│  wait() / join()         │
                                  ▼                          │
                         TIMED_WAITING / WAITING ────────────┘
                                  │
        RUNNABLE ── run() terminé / exception ──▶ TERMINATED
\`\`\`

| État (\`Thread.State\`) | Signification | Comment y entrer | Comment en sortir |
|---|---|---|---|
| \`NEW\` | Thread créé, pas encore démarré | \`new Thread(...)\` | \`start()\` |
| \`RUNNABLE\` | Prêt ou en cours d’exécution (y compris E/S en attente côté JVM) | après \`start()\`, réveil, verrou obtenu | ordonnanceur, fin de \`run()\` |
| \`BLOCKED\` | Attend un **verrou de moniteur** (\`synchronized\`) | entrée dans un bloc/méthode \`synchronized\` détenu par un autre thread | verrou obtenu |
| \`WAITING\` | Attend indéfiniment un signal | \`Object.wait()\`, \`join()\` sans délai, \`LockSupport.park()\`, \`Condition.await()\` | \`notify\`/\`notifyAll\` (après réacquisition du verrou), fin du thread joint |
| \`TIMED_WAITING\` | Attend avec une limite de temps | \`Thread.sleep(ms)\`, \`join(ms)\`, \`wait(ms)\`, \`tryLock(timeout)\` | expiration du délai ou signal |
| \`TERMINATED\` | \`run()\` terminé (normalement ou par exception) | fin d’exécution | — (définitif) |

\`RUNNABLE\` regroupe « prêt à s’exécuter » et « en cours d’exécution » : la JVM ne distingue pas les deux via \`getState()\`. Un thread bloqué sur une E/S (réseau, disque) est également \`RUNNABLE\`.

## \`sleep\` et \`join\` : attendre

- \`Thread.sleep(long ms)\` (et \`sleep(ms, ns)\`) : endort le **thread courant** dans \`TIMED_WAITING\`. C’est une méthode **statique**. Elle déclare \`InterruptedException\` (exception **vérifiée**).
- \`t.join()\` : le thread **appelant** attend la fin de \`t\`. \`join(ms)\` attend au plus \`ms\` millisecondes. \`join()\` lève aussi \`InterruptedException\`.
- Un thread peut s’interrompre lui-même ou interrompre un autre via \`interrupt()\`.

## Interruption : un mécanisme coopératif

\`t.interrupt()\` ne « tue » pas brutalement le thread : elle lève un **drapeau d’interruption**.

- Si \`t\` est dans \`sleep\`, \`wait\`, \`join\` ou \`Condition.await\`, le drapeau est **effacé** et l’appel lève \`InterruptedException\`.
- Sinon, le drapeau est **positionné** : à \`t\` de le vérifier avec \`Thread.currentThread().isInterrupted()\` ou la méthode statique \`Thread.interrupted()\` (qui **efface** le drapeau).

\`\`\`java
// Modèle correct de gestion d'une interruption
try {
    while (!Thread.currentThread().isInterrupted() && encoreDuTravail()) {
        Thread.sleep(100);        // peut lever InterruptedException
        traiter();
    }
} catch (InterruptedException e) {
    Thread.currentThread().interrupt(); // RESTAURER le drapeau pour l'appelant
} finally {
    libererRessources();          // nettoyage
}
\`\`\`

| Méthode | Rôle | Effet sur le drapeau |
|---|---|---|
| \`interrupt()\` | Demande l’interruption | Positionne le drapeau (ou lève l’exception si le thread est en attente) |
| \`isInterrupted()\` | Teste le drapeau | Ne modifie pas le drapeau |
| \`Thread.interrupted()\` | Teste le drapeau **du thread courant** | **Efface** le drapeau |

:::exam Règle d’or de l’interruption
Dans un \`catch (InterruptedException e)\`, **ne laissez pas le bloc vide** : soit vous propagez (\`throws\`), soit vous **restaurez** l’état avec \`Thread.currentThread().interrupt()\` avant de rendre la main. Sinon, l’appelant ne saura jamais que le thread a été interrompu.
:::

## Annulation coopérative

Pour arrêter proprement un calcul long, on combine un **drapeau \`volatile\`** décidé par le code métier et l’interruption :

\`\`\`java
class Calcul implements Runnable {
    private volatile boolean arrete = false;   // décision applicative
    void arreter() { arrete = true; }
    @Override public void run() {
        while (!arrete && !Thread.currentThread().isInterrupted()) {
            // une unité de travail
        }
    }
}
\`\`\`

## Méthodes dépréciées et dangereuses

| Méthode | Statut | Pourquoi c’est dangereux |
|---|---|---|
| \`stop()\`, \`stop(Throwable)\` | **Dépréciée** depuis Java 1.2 | Libère brutalement tous les verrous : objet laissé dans un état incohérent |
| \`suspend()\` / \`resume()\` | **Dépréciées** | Peuvent provoquer un **interblocage** si le thread suspendu détient un verrou attendu |
| \`destroy()\` | Dépréciée, jamais implémentée | — |

Remplacez-les par l’interruption coopérative ou un drapeau \`volatile\`.

## Démons, priorité et \`yield\`

- **Thread démon** : \`t.setDaemon(true)\` (à appeler **avant** \`start()\`, sinon \`IllegalThreadStateException\`). Un démon ne maintient pas la JVM en vie : quand tous les threads **non démons** sont terminés, la JVM s’arrête et les démons sont abandonnés. Le GC et certains serveurs de minuterie sont des démons. Un thread hérite du statut démon et de la priorité de son parent.
- **Priorité** : \`setPriority(int)\` entre \`Thread.MIN_PRIORITY\` (1) et \`Thread.MAX_PRIORITY\` (10), défaut \`NORM_PRIORITY\` (5). Ce n’est qu’une **indication** pour l’ordonnanceur : aucune garantie d’ordre, ne fondez jamais votre correction sur la priorité.
- **\`Thread.yield()\`** : suggère à l’ordonnanceur de céder le processeur au thread de même priorité. Simple indication, non fiable pour la synchronisation.

:::piege \`setDaemon(true)\` après \`start()\`
Sur un thread déjà démarré, \`setDaemon\` lève \`IllegalThreadStateException\`. De même \`setPriority\` lève \`IllegalArgumentException\` hors de l’intervalle 1–10.
:::

:::memo Résumé
- 6 états : \`NEW\`, \`RUNNABLE\`, \`BLOCKED\`, \`WAITING\`, \`TIMED_WAITING\`, \`TERMINATED\`.
- \`sleep\` → \`TIMED_WAITING\` ; \`join\` → \`WAITING\` (ou \`TIMED_WAITING\` avec délai) ; moniteur occupé → \`BLOCKED\`.
- \`interrupt()\` est coopératif ; capturer \`InterruptedException\` puis restaurer le drapeau si nécessaire.
- \`stop/suspend/resume\` : dépréciés et dangereux. Démons : \`setDaemon(true)\` avant \`start()\`.
:::`,
      examples: [
        {
          id: 'ch6-cycle-vie-demo',
          title: 'États NEW / TERMINATED et interruption d’un thread endormi',
          code: `import java.util.concurrent.CountDownLatch;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        CountDownLatch feuVert = new CountDownLatch(1);
        CountDownLatch endormi = new CountDownLatch(1);

        Thread ouvrier = new Thread(() -> {
            try {
                feuVert.await();
                endormi.countDown();
                System.out.println("  [ouvrier] démarre");
                System.out.println("  [ouvrier] entre en sommeil");
                Thread.sleep(10_000);
                System.out.println("  [ouvrier] réveil normal (jamais atteint ici)");
            } catch (InterruptedException e) {
                System.out.println("  [ouvrier] InterruptedException capturée, drapeau = "
                        + Thread.currentThread().isInterrupted());
            } finally {
                System.out.println("  [ouvrier] nettoyage dans finally");
            }
        }, "ouvrier");

        System.out.println("Avant start : " + ouvrier.getState() + " / isAlive=" + ouvrier.isAlive());
        ouvrier.start();
        System.out.println("Après start : isAlive=" + ouvrier.isAlive());

        feuVert.countDown();
        endormi.await();
        ouvrier.interrupt();
        ouvrier.join();

        System.out.println("Après join : " + ouvrier.getState() + " / isAlive=" + ouvrier.isAlive());
        System.out.println("Drapeau du thread principal : " + Thread.currentThread().isInterrupted());
    }
}
`,
          expected: `Avant start : NEW / isAlive=false
Après start : isAlive=true
  [ouvrier] démarre
  [ouvrier] entre en sommeil
  [ouvrier] InterruptedException capturée, drapeau = false
  [ouvrier] nettoyage dans finally
Après join : TERMINATED / isAlive=false
Drapeau du thread principal : false
`,
          note: 'Les deux `CountDownLatch` imposent un ordre d’affichage déterministe. `interrupt()` fait lever `InterruptedException` à `sleep` et **efface** le drapeau : `isInterrupted()` vaut `false` dans le `catch`, d’où l’intérêt de le restaurer si l’on veut propager l’annulation.'
        }
      ]
    },
    {
      id: 'ch6-synchronisation',
      title: 'Conditions de course, synchronized, volatile et ReentrantLock',
      content: `## Qu’est-ce qu’une condition de course ?

Une **condition de course** (*race condition*) survient lorsque le résultat d’un programme dépend du **timing relatif** de plusieurs threads accédant sans coordination à une ressource partagée, et que certaines exécutions produisent un résultat incorrect.

\`\`\`java
// compteur PARTAGÉ par deux threads : le résultat n'est pas 20 000 garanti
compteur++;    // 1) lit compteur   2) calcule +1   3) écrit la nouvelle valeur
\`\`\`

\`count++\` n’est **pas atomique** : il se décompose en lecture, calcul et écriture. Deux threads peuvent lire la même valeur \`5\`, calculer \`6\` chacun et écrire \`6\` : un incrément est perdu. De même, les champs \`long\` et \`double\` ne sont pas garantis atomiques sans \`volatile\` (accès 64 bits potentiellement non atomique selon la JLS).

## Les trois problèmes de la mémoire partagée

| Problème | Question | Solution |
|---|---|---|
| **Atomicité** | Une opération composite est-elle indivisible ? | \`synchronized\`, \`Lock\`, classes \`Atomic*\` |
| **Visibilité** | Un thread voit-il la dernière écriture d’un autre thread ? | \`volatile\`, \`synchronized\`, \`join\`, \`Lock\`, champs \`final\` |
| **Ordre (réordonnancement)** | Les instructions sont-elles vues dans l’ordre du code ? | \`volatile\`, \`synchronized\`, relation *happens-before* |

Sans synchronisation, un thread peut lire une valeur **ancienne** conservée dans un registre ou un cache du processeur, même si un autre thread a déjà écrit la nouvelle valeur.

## Le modèle de mémoire Java et *happens-before*

La JVM garantit une relation d’ordre partielle appelée **happens-before** : si une action A *happens-before* B, alors toute écriture faite avant A est **visible** par B. Règles principales :

- Pour un même thread, chaque instruction *happens-before* la suivante (program order).
- \`unlock\` d’un verrou *happens-before* le \`lock\` ultérieur du **même** verrou.
- \`start()\` d’un thread *happens-before* toutes les actions de ce thread.
- Toutes les actions d’un thread *happens-before* le retour d’un \`join()\` réussi sur ce thread.
- L’écriture d’un champ \`volatile\` *happens-before* toute lecture ultérieure de ce champ.

C’est grâce à \`join()\` que \`main\` voit de façon sûre les résultats calculés par les threads dans les exemples.

## \`synchronized\` : verrou intrinsèque (moniteur)

Chaque objet possède un **moniteur** (verrou intrinsèque) ; chaque classe en possède un pour ses blocs \`static synchronized\`.

\`\`\`java
class Compteur {
    private int valeur = 0;

    public synchronized void incrementer() {   // verrou = this
        valeur++;
    }

    public void incrementerBloc() {
        synchronized (this) {                  // même verrou que la méthode synchronized
            valeur++;
        }
    }

    public static synchronized void statique() { /* verrou = Compteur.class */ }
}
\`\`\`

- Un seul thread à la fois peut détenir le verrou d’un objet donné : les autres entrent en état \`BLOCKED\`.
- Le verrou est **réentrant** : un thread qui le détient peut ré-entrer dans un autre bloc \`synchronized\` sur le même objet.
- Le verrou est **libéré** à la sortie normale **ou** exceptionnelle du bloc.
- **Piège** : \`synchronized\` sur deux instances différentes ne protège rien pour des données partagées ; les méthodes \`static synchronized\` et \`synchronized\` d’instance utilisent **deux verrous différents**.

| | Méthode \`synchronized\` | Bloc \`synchronized (obj)\` |
|---|---|---|
| Granularité | Toute la méthode | Section critique choisie |
| Verrou | \`this\` (ou \`Classe.class\`) | Objet désigné explicitement |
| Performance | Bloque aussi les parties non critiques | Meilleure concurrence |
| Risque | Expose le verrou au code externe | Verrouillage sur un objet dédié possible |

:::astuce Verrou privé
Pour un bloc \`synchronized\`, mieux vaut verrouiller sur un objet **dédié** \`private final Object verrou = new Object();\` que sur \`this\` ou sur une instance accessible de l’extérieur (qui pourrait la verrouiller à l’insu de votre code).
:::

## \`volatile\` : visibilité sans atomicité

\`volatile\` garantit que **chaque lecture** se fait en mémoire et que **chaque écriture** est immédiatement visible ; il interdit aussi certains réordonnancements.

\`\`\`java
private volatile boolean running = true; // parfait pour un drapeau d'arrêt
\`\`\`

| Opération | \`volatile\` suffit ? |
|---|---|
| Écrire/lire un \`boolean\` ou une référence (drapeau) | **Oui** |
| \`compteur++\` | **Non** : toujours read-modify-write non atomique |
| Écrire deux champs liés (cohérence d’ensemble) | **Non** : utilisez un verrou ou une classe immuable |

## \`ReentrantLock\` : verrou explicite

\`java.util.concurrent.locks.ReentrantLock\` offre les mêmes garanties que \`synchronized\`, avec plus de contrôle :

\`\`\`java
private final ReentrantLock verrou = new ReentrantLock(true); // true = équitable
private int valeur = 0;

public void incrementer() {
    verrou.lock();
    try {
        valeur++;
    } finally {
        verrou.unlock();     // TOUJOURS dans finally
    }
}

public boolean essayer() {
    if (verrou.tryLock()) {                 // tentative immédiate
        try { /* ... */ return true; } finally { verrou.unlock(); }
    }
    return false;
}
// verrou.tryLock(100, TimeUnit.MILLISECONDS) : attend au plus 100 ms
\`\`\`

| Fonctionnalité | \`synchronized\` | \`ReentrantLock\` |
|---|---|---|
| Libération automatique | Oui (sortie du bloc) | **Non** : \`unlock()\` dans \`finally\` obligatoire |
| \`tryLock\` (sans attendre) | Non | **Oui** |
| Attente avec délai | Non | **Oui** (\`tryLock(timeout)\`) |
| Équité (*fairness*) | Non | Optionnelle (souvent plus lente) |
| Interruption pendant l’attente | Non | **Oui** (\`lockInterruptibly\`) |
| Conditions multiples (\`Condition\`) | Une seule attente par moniteur | Plusieurs \`Condition\` (\`await\`/\`signal\`) |
| Simplicité / lisibilité | **Meilleure** | Plus verbeuse |

- **Équité** (\`new ReentrantLock(true)\`) : les threads sont servis dans l’ordre d’arrivée (FIFO), au prix du débit. Par défaut, le verrou est **non équitable**.
- **\`ReentrantReadWriteLock\`** : deux verrous, un de **lecture** partagé (plusieurs lecteurs simultanés) et un d’**écriture** exclusif ; utile quand les lectures dominent. \`StampedLock\` (Java 8) ajoute des lectures optimistes.
- \`tryLock\` sans argument ne respecte **pas** l’équité ; \`tryLock(timeout)\` la respecte.

## Immutabilité et conception sans verrou

- Un objet **immuable** (\`final class\`, champs \`private final\`, aucune méthode mutatrice, copie défensive des collections) est **sûr de fait** pour le partage entre threads. Exemples : \`String\`, \`Integer\`, \`LocalDate\`, les *records* composés uniquement de champs immuables.
- Si un état n’est **jamais partagé** (variable locale à une méthode, objet propre à un thread), aucune synchronisation n’est nécessaire.
- Les classes **\`AtomicInteger\`, \`AtomicLong\`, \`AtomicReference\`** réalisent les incréments/comparaisons de façon atomique grâce aux instructions CPU **CAS** (*compare-and-swap*), souvent plus rapides qu’un verrou.
- **\`LongAdder\` / \`DoubleAdder\`** répartissent le compteur sur plusieurs cellules : très efficaces sous forte contention quand on lit rarement la valeur.

\`\`\`java
private final AtomicInteger compteur = new AtomicInteger();
compteur.incrementAndGet();                 // ++ atomique
compteur.compareAndSet(attendu, nouveau);   // CAS
compteur.addAndGet(5);                      // += 5 atomique
\`\`\`

:::exam Ce qu’il faut savoir réciter
- \`count++\` n’est pas atomique (lecture, calcul, écriture).
- \`synchronized\` assure **atomicité + visibilité** via le moniteur de l’objet ; le verrou est réentrant et libéré en cas d’exception.
- \`volatile\` assure **visibilité + ordre** mais **pas** l’atomicité de \`++\`.
- \`ReentrantLock\` : \`unlock()\` dans \`finally\`, \`tryLock\`, équité optionnelle, \`lockInterruptibly\`, plusieurs \`Condition\`.
- *Happens-before* : \`start()\` → actions du thread ; actions du thread → retour du \`join()\` ; \`unlock\` → \`lock\` suivant ; écriture \`volatile\` → lecture \`volatile\`.
- Une classe **immuable** ou des données **non partagées** éliminent le besoin de synchronisation.
:::

:::piege \`synchronized\` et attente
Ne bloquez jamais un thread qui détient un verrou pendant une opération longue (E/S, appel réseau, \`sleep\`) : les autres threads attendent. De plus, un thread en \`wait()\` **libère** le moniteur, mais un thread en \`sleep()\` le **conserve**.
:::`,
      examples: [
        {
          id: 'ch6-synchronisation-demo',
          title: 'synchronized, ReentrantLock et AtomicInteger : 20 000 incréments exacts',
          code: `import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.ReentrantLock;

public class Main {
    static class CompteurSynchronise {
        private int valeur = 0;
        synchronized void incrementer() { valeur++; }
        synchronized int valeur() { return valeur; }
    }

    static class CompteurLock {
        private final ReentrantLock verrou = new ReentrantLock();
        private int valeur = 0;
        void incrementer() {
            verrou.lock();
            try {
                valeur++;
            } finally {
                verrou.unlock();
            }
        }
        int valeur() {
            verrou.lock();
            try {
                return valeur;
            } finally {
                verrou.unlock();
            }
        }
    }

    static void lancerDeuxThreads(String prefixe, Runnable tache) throws InterruptedException {
        Thread t1 = new Thread(tache, prefixe + "-1");
        Thread t2 = new Thread(tache, prefixe + "-2");
        t1.start();
        t2.start();
        t1.join();
        t2.join();
    }

    public static void main(String[] args) throws InterruptedException {
        CompteurSynchronise synchronise = new CompteurSynchronise();
        lancerDeuxThreads("sync", () -> {
            for (int i = 0; i < 10_000; i++) synchronise.incrementer();
        });
        System.out.println("synchronized   : " + synchronise.valeur());

        CompteurLock avecLock = new CompteurLock();
        lancerDeuxThreads("lock", () -> {
            for (int i = 0; i < 10_000; i++) avecLock.incrementer();
        });
        System.out.println("ReentrantLock  : " + avecLock.valeur());

        AtomicInteger atomique = new AtomicInteger();
        lancerDeuxThreads("atomic", () -> {
            for (int i = 0; i < 10_000; i++) atomique.incrementAndGet();
        });
        System.out.println("AtomicInteger  : " + atomique.get());

        long[] sommes = new long[2];
        Thread t1 = new Thread(() -> {
            long s = 0;
            for (int i = 1; i <= 1000; i++) s += i;
            sommes[0] = s;
        }, "local-1");
        Thread t2 = new Thread(() -> {
            long s = 0;
            for (int i = 1; i <= 1000; i++) s += i;
            sommes[1] = s;
        }, "local-2");
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println("Sommes locales : " + sommes[0] + " + " + sommes[1] + " = " + (sommes[0] + sommes[1]));
    }
}
`,
          expected: `synchronized   : 20000
ReentrantLock  : 20000
AtomicInteger  : 20000
Sommes locales : 500500 + 500500 = 1001000
`,
          note: 'Deux threads effectuent chacun 10 000 incréments : la section critique (`synchronized` ou `ReentrantLock`) et le CAS d’`AtomicInteger` garantissent exactement 20 000. Les sommes locales utilisent deux cases distinctes du tableau : aucune donnée n’est partagée en écriture, donc aucun verrou n’est nécessaire.'
        }
      ]
    },
    {
      id: 'ch6-wait-notify',
      title: 'Coopération entre threads : wait/notify et BlockingQueue',
      content: `## Pourquoi \`wait\` / \`notify\` ?

Un thread peut avoir besoin d’**attendre une condition** (tampon non vide, place disponible, ressource prête). Le mauvais réflexe est l’**attente active** (*busy waiting*) : \`while (!condition) { }\` consomme du CPU et peut empêcher l’autre thread de progresser. \`Object.wait()\` libère le verrou et endort le thread jusqu’à ce qu’un autre thread le réveille.

## Le contrat de \`wait\` / \`notify\` / \`notifyAll\`

Ces trois méthodes sont **finales** dans \`Object\` : elles s’appellent **uniquement** en détenant le moniteur de l’objet (\`synchronized\`), sinon \`IllegalMonitorStateException\`.

| Méthode | Rôle | État du thread | Verrou |
|---|---|---|---|
| \`wait()\` | Attend un signal | \`WAITING\` | **Libéré** pendant l’attente, **réacquis** au réveil |
| \`wait(long ms)\` / \`wait(ms, ns)\` | Attend avec délai maximal | \`TIMED_WAITING\` | idem |
| \`notify()\` | Réveille **un** thread en attente (choix arbitraire) | le réveillé passe en \`BLOCKED\` jusqu’à obtenir le verrou | conservé par l’appelant |
| \`notifyAll()\` | Réveille **tous** les threads en attente | idem | conservé |

Le schéma **obligatoire** côté consommateur :

\`\`\`java
synchronized (verrou) {
    while (!condition) {        // TOUJOURS une boucle while, jamais un if !
        verrou.wait();          // libère le verrou et attend
    }
    // ici la condition est vraie ET nous détenons le verrou
    faireLeTravail();
}
\`\`\`

Et côté producteur :

\`\`\`java
synchronized (verrou) {
    modifierEtatQuiRendLaConditionVraie();
    verrou.notifyAll();         // ou notify() si un seul type d'attente
}
\`\`\`

:::piege Les trois erreurs classiques de wait/notify
- **\`if\` au lieu de \`while\`** : *spurious wakeup* (réveil spontané sans signal, autorisé par la spécification) ou vol du signal par un autre thread → la condition peut être fausse au réveil. La boucle \`while\` re-teste la condition après chaque réveil.
- **Signal perdu** (*lost wakeup*) : si \`notify()\` est appelé **avant** que l’autre thread n’entre en \`wait()\`, le signal est perdu et le consommateur attend indéfiniment. C’est pourquoi on mémorise la condition dans l’état partagé et on la teste **sous le verrou**.
- **Oublier \`notifyAll()\`** : avec plusieurs consommateurs/producteurs, \`notify()\` peut réveiller un thread qui ne peut pas progresser (un producteur réveillé alors que le tampon est plein), tous les autres restant endormis → **interblocage**. Préférez \`notifyAll()\` sauf cas très maîtrisé.
:::

Autres règles :
- \`wait()\` doit être appelé dans un bloc \`synchronized\` sur **le même objet** que celui sur lequel on appelle \`wait\`.
- Le réveil après \`notify()\` n’est pas immédiat : le thread réveillé doit **réacquérir le verrou** avant de reprendre \`wait()\`.
- \`Thread.sleep()\` **ne libère pas** le verrou, contrairement à \`wait()\`.

## Producteur-consommateur sur un tampon borné

Le motif **producteur-consommateur** découple la production de la consommation via un tampon de capacité limitée :

\`\`\`diagram
[Producteur] ──dépose──▶ ┌──────────────┐ ──retire──▶ [Consommateur]
                         │ Tampon borné │
                         │ [ ][ ][ ]    │
                         └──────────────┘
Producteur    : attend si tampon PLEIN   (while (taille == capacite) wait())
Consommateur  : attend si tampon VIDE    (while (taille == 0) wait())
Chacun notifie l'autre après avoir modifié l'état partagé.
\`\`\`

Variante \`Lock\` + \`Condition\` (plus lisible avec deux attentes distinctes) :

\`\`\`java
private final ReentrantLock lock = new ReentrantLock();
private final Condition nonVide = lock.newCondition();
private final Condition nonPlein = lock.newCondition();
// producteur   : while (plein) nonPlein.await(); ... nonVide.signalAll();
// consommateur : while (vide)  nonVide.await();  ... nonPlein.signalAll();
\`\`\`

## \`BlockingQueue\` : la solution prête à l’emploi

\`java.util.concurrent.BlockingQueue<E>\` encapsule exactement ce mécanisme, correctement et efficacement. On n’écrit plus \`wait\`/\`notify\` à la main.

| Méthode | File pleine / vide | Comportement |
|---|---|---|
| \`add(e)\` / \`remove()\` | Échoue | Lève \`IllegalStateException\` / \`NoSuchElementException\` |
| \`offer(e)\` / \`poll()\` | Retourne \`false\` / \`null\` | Ne bloque pas |
| \`offer(e, timeout, unit)\` / \`poll(timeout, unit)\` | Attend un peu | Retourne \`false\` / \`null\` après expiration |
| **\`put(e)\` / \`take()\`** | **Bloque** | Attend qu’une place / qu’un élément soit disponible ; lève \`InterruptedException\` |

### Implémentations usuelles

| Classe | Particularité | Ordre |
|---|---|---|
| \`ArrayBlockingQueue\` | Capacité **fixe** obligatoire, tableau circulaire, **un** verrou | **FIFO** |
| \`LinkedBlockingQueue\` | Capacité optionnelle (par défaut \`Integer.MAX_VALUE\`), deux verrous (dépôt/retrait) | **FIFO** |
| \`PriorityBlockingQueue\` | File de priorité **non bornée** | Ordre de \`Comparable\`/\`Comparator\` |
| \`SynchronousQueue\` | Capacité **zéro** : chaque \`put\` attend un \`take\` (transfert direct) | — |
| \`DelayQueue\` | Éléments \`Delayed\` disponibles après leur délai (non bornée) | Délai d’expiration |

### Le motif de la « pilule empoisonnée » (*poison pill*)

Pour terminer proprement un ou plusieurs consommateurs qui lisent une file sans fin : le producteur dépose un **objet sentinelle** (une valeur réservée comme \`-1\` ou un objet \`POISON\` typé). À sa réception, le consommateur s’arrête. Autres approches : \`interrupt()\` des consommateurs, ou \`poll(timeout)\` avec drapeau d’arrêt.

## Pourquoi \`java.util.concurrent\` ?

- **Abstractions sûres** : files bloquantes, verrous, variables atomiques, exécuteurs — moins de code artisanal, donc moins de bugs.
- **Performance** : implémentations optimisées (deux verrous sur \`LinkedBlockingQueue\`, CAS, algorithmes *wait-free* pour \`ConcurrentLinkedQueue\`).
- **Annulation et délais** : \`offer\`/\`poll\` avec timeout, \`Future.cancel\`, interruptions.
- **Composants de coordination** : \`CountDownLatch\`, \`CyclicBarrier\`, \`Semaphore\`, \`Phaser\`.

:::exam À retenir
- \`wait\`/\`notify\`/\`notifyAll\` s’appellent **sous verrou** sur le même objet ; \`wait\` libère le verrou, \`sleep\` non.
- Toujours tester la condition dans un **\`while\`** (réveil spontané, vol de signal).
- \`BlockingQueue\` : \`put\`/\`take\` bloquent, \`offer\`/\`poll\` non bloquants, \`add\`/\`remove\` lèvent une exception.
- \`ArrayBlockingQueue\` = capacité fixe et FIFO ; \`LinkedBlockingQueue\` = capacité optionnelle (non bornée par défaut, attention à la mémoire) ; \`SynchronousQueue\` = capacité zéro ; \`PriorityBlockingQueue\` = tri par priorité ; \`DelayQueue\` = disponibilité différée.
- Terminer un consommateur : pilule empoisonnée, interruption ou \`poll\` avec délai + drapeau.
:::`,
      examples: [
        {
          id: 'ch6-wait-notify-demo',
          title: 'Producteur-consommateur avec wait/notify sur un tampon borné',
          code: `import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

public class Main {
    static class Tampon {
        private final Deque<Integer> file = new ArrayDeque<>();
        private final int capacite;

        Tampon(int capacite) { this.capacite = capacite; }

        synchronized void deposer(int valeur) throws InterruptedException {
            while (file.size() == capacite) {
                wait();                       // tampon plein : libère le verrou
            }
            file.addLast(valeur);
            notifyAll();                      // réveille les consommateurs
        }

        synchronized int retirer() throws InterruptedException {
            while (file.isEmpty()) {
                wait();                       // tampon vide : libère le verrou
            }
            int valeur = file.removeFirst();
            notifyAll();                      // réveille les producteurs
            return valeur;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Tampon tampon = new Tampon(2);
        List<Integer> consommes = new ArrayList<>();

        Thread producteur = new Thread(() -> {
            try {
                for (int i = 1; i <= 6; i++) {
                    tampon.deposer(i * 10);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "producteur");

        Thread consommateur = new Thread(() -> {
            try {
                for (int i = 0; i < 6; i++) {
                    consommes.add(tampon.retirer());
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "consommateur");

        producteur.start();
        consommateur.start();
        producteur.join();
        consommateur.join();

        System.out.println("Valeurs consommées : " + consommes);
        System.out.println("Nombre : " + consommes.size());
    }
}
`,
          expected: `Valeurs consommées : [10, 20, 30, 40, 50, 60]
Nombre : 6
`,
          note: 'Le tampon de capacité 2 force le producteur à attendre ; la boucle `while` re-teste la condition après chaque réveil. Un seul producteur et un seul consommateur garantissent l’ordre FIFO des valeurs ; la liste est affichée après les deux `join()`.'
        },
        {
          id: 'ch6-blockingqueue-demo',
          title: 'Producteur-consommateur avec ArrayBlockingQueue et pilule empoisonnée',
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;

public class Main {
    private static final int POISON = -1;

    public static void main(String[] args) throws InterruptedException {
        BlockingQueue<Integer> file = new ArrayBlockingQueue<>(3);
        List<Integer> consommes = new ArrayList<>();

        Thread producteur = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) {
                    file.put(i * i);      // 1, 4, 9, 16, 25
                }
                file.put(POISON);         // signal de fin
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "producteur");

        Thread consommateur = new Thread(() -> {
            try {
                while (true) {
                    int valeur = file.take();
                    if (valeur == POISON) {
                        break;
                    }
                    consommes.add(valeur);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "consommateur");

        producteur.start();
        consommateur.start();
        producteur.join();
        consommateur.join();

        System.out.println("Carrés consommés : " + consommes);
        System.out.println("Taille finale de la file : " + file.size());
    }
}
`,
          expected: `Carrés consommés : [1, 4, 9, 16, 25]
Taille finale de la file : 0
`,
          note: '`put` bloque quand la file de capacité 3 est pleine, `take` bloque quand elle est vide. La pilule `POISON` termine la boucle du consommateur sans interruption brutale ; le `join()` garantit que tout est consommé avant l’affichage.'
        }
      ]
    },
    {
      id: 'ch6-executors',
      title: 'ExecutorService, Callable, Future et CompletableFuture',
      content: `## Pourquoi un pool de threads ?

Créer un thread coûte cher : réservation de pile, appels système, ordonnancement. Dans un serveur traitant des milliers de requêtes, créer un thread par requête épuise la mémoire et le CPU en changements de contexte. Un **pool** réutilise un ensemble de threads déjà créés et borne leur nombre.

\`\`\`diagram
  submit(tâche) ──▶ ┌───────────────────────────────┐
                    │  File de tâches (bloquante)   │
                    └───────────┬───────────────────┘
                ┌───────────────┼───────────────┐
                ▼               ▼               ▼
           [Thread 1]      [Thread 2]      [Thread 3]   ← pool fixe de 3 threads
                │               │               │
                └──────── résultats dans les Future ──────▶ appelant
\`\`\`

## \`Executors\` : créer un \`ExecutorService\`

| Fabrique | Pool | Comportement | Risque |
|---|---|---|---|
| \`Executors.newFixedThreadPool(n)\` | \`n\` threads | File **non bornée** de tâches | Accumulation mémoire si le producteur est plus rapide |
| \`Executors.newCachedThreadPool()\` | 0 à \`Integer.MAX_VALUE\` | Réutilise les threads inactifs 60 s, en crée au besoin | Explosion du nombre de threads |
| \`Executors.newSingleThreadExecutor()\` | 1 thread | Exécution séquentielle, ordre de soumission garanti | Goulot d’étranglement |
| \`Executors.newScheduledThreadPool(n)\` | \`n\` threads | Tâches différées ou périodiques | — |
| \`Executors.newWorkStealingPool()\` | parallélisme CPU | Vol de tâches (ForkJoinPool) | — |

\`ExecutorService\` hérite de \`Executor\` (\`execute(Runnable)\` sans retour). \`submit(...)\` renvoie un **\`Future\`** ; \`invokeAll\`, \`invokeAny\`, \`shutdown\`, \`shutdownNow\`, \`awaitTermination\` complètent l’interface.

## \`Callable<V>\` et \`Future<V>\`

- **\`Runnable\`** : \`void run()\`, ne renvoie rien, ne peut lever d’exception vérifiée.
- **\`Callable<V>\`** : \`V call() throws Exception\` — renvoie une valeur et peut lever n’importe quelle exception.

\`\`\`java
ExecutorService pool = Executors.newFixedThreadPool(4);
Future<Integer> f = pool.submit(() -> 6 * 7);      // Callable<Integer>
int resultat = f.get();                            // bloque jusqu'à la fin (42)
\`\`\`

| Méthode de \`Future\` | Rôle |
|---|---|
| \`get()\` | Attend et renvoie le résultat ; lève \`ExecutionException\` (enveloppe l’exception de la tâche) ou \`InterruptedException\` |
| \`get(timeout, unit)\` | Idem avec délai maximal (\`TimeoutException\`) |
| \`isDone()\` | Vrai si terminé (normalement, annulé ou en échec) |
| \`isCancelled()\` | Vrai si annulé |
| \`cancel(mayInterrupt)\` | Tente d’annuler ; si \`true\`, interrompt le thread en cours d’exécution |

\`\`\`java
try {
    int v = f.get();
} catch (ExecutionException e) {
    Throwable cause = e.getCause();    // l'exception réelle levée par call()
} catch (InterruptedException e) {
    Thread.currentThread().interrupt();
}
\`\`\`

\`invokeAll(List<Callable<T>>)\` soumet toutes les tâches et rend une liste de \`Future\` **dans le même ordre**, une fois toutes terminées. \`invokeAny\` rend le résultat de la première tâche réussie et annule les autres.

## Arrêt propre : \`shutdown\` vs \`shutdownNow\`

| Méthode | Effet |
|---|---|
| \`shutdown()\` | N’accepte plus de nouvelles tâches ; exécute les tâches **déjà soumises** ; le pool se termine ensuite |
| \`shutdownNow()\` | Tente d’**interrompre** les tâches en cours, **retourne** la liste des tâches jamais exécutées |
| \`awaitTermination(timeout, unit)\` | Attend la fin effective du pool ; renvoie \`true\` si terminé à temps |
| \`isShutdown()\` / \`isTerminated()\` | États du pool |

\`\`\`java
ExecutorService pool = Executors.newFixedThreadPool(4);
try {
    // soumettre des tâches...
} finally {
    pool.shutdown();
    try {
        if (!pool.awaitTermination(30, TimeUnit.SECONDS)) {
            pool.shutdownNow();
        }
    } catch (InterruptedException e) {
        pool.shutdownNow();
        Thread.currentThread().interrupt();
    }
}
\`\`\`

:::memo \`ExecutorService\` et \`try-with-resources\`
Depuis **Java 19**, \`ExecutorService\` implémente \`AutoCloseable\` : \`try (ExecutorService pool = Executors.newFixedThreadPool(4)) { ... }\` ferme le pool (équivalent de \`shutdown\` + attente). En **Java 17**, cette écriture **ne compile pas** : utilisez \`try/finally\` avec \`shutdown()\` puis \`awaitTermination\`. En Java 21, \`Executors.newVirtualThreadPerTaskExecutor()\` crée un thread virtuel par tâche.
:::

## \`CompletableFuture\` : programmation asynchrone composable

\`CompletableFuture<T>\` implémente \`Future<T>\` et \`CompletionStage<T>\` : on enchaîne les étapes **sans bloquer** avec des fonctions de rappel. Sans exécuteur explicite, les étapes asynchrones s’exécutent sur le **\`ForkJoinPool.commonPool()\`** (parallélisme généralement égal au nombre de cœurs − 1) ; on peut passer un \`Executor\` dédié en second argument.

| Méthode | Signature simplifiée | Rôle |
|---|---|---|
| \`supplyAsync(Supplier<U>)\` | \`() -> U\` | Lance un calcul asynchrone avec résultat |
| \`runAsync(Runnable)\` | \`() -> void\` | Lance une action asynchrone sans résultat |
| \`thenApply(Function<T,U>)\` | \`T -> U\` | Transforme le résultat (comme \`map\`) |
| \`thenCompose(Function<T, CompletableFuture<U>>)\` | \`T -> CompletableFuture<U>\` | Enchaîne un autre calcul asynchrone (comme \`flatMap\`), évite \`CompletableFuture<CompletableFuture<U>>\` |
| \`thenCombine(CompletionStage<U>, BiFunction<T,U,V>)\` | \`(T,U) -> V\` | Combine deux résultats indépendants |
| \`thenAccept(Consumer<T>)\` | \`T -> void\` | Consomme le résultat |
| \`exceptionally(Function<Throwable,T>)\` | \`Throwable -> T\` | Fournit une valeur de repli en cas d’échec |
| \`handle(BiFunction<T,Throwable,U>)\` | \`(T, Throwable) -> U\` | Traite succès **et** échec |
| \`join()\` / \`get()\` | — | Attend le résultat ; \`join\` lève \`CompletionException\` (non vérifiée), \`get\` lève \`ExecutionException\` |

\`\`\`java
CompletableFuture<Integer> f = CompletableFuture
        .supplyAsync(() -> 21)
        .thenApply(n -> n * 2);                       // 42
int valeur = f.join();
\`\`\`

:::piege Pièges de \`CompletableFuture\`
- Sans suffixe \`Async\`, les étapes \`thenApply\` s’exécutent dans le thread qui termine l’étape précédente (ou l’appelant). Si la fonction est longue ou bloquante, elle occupe un thread du \`commonPool\`. Pour les tâches bloquantes (E/S), fournissez un exécuteur dédié : \`supplyAsync(..., executor)\`, \`thenApplyAsync(..., executor)\`.
- \`CompletableFuture\` ne s’arrête pas avec le pool : le \`commonPool\` est constitué de threads **démons**, la JVM peut donc se terminer avant qu’un calcul oublié n’aboutisse.
- Une exception dans une étape est enveloppée dans \`CompletionException\` ; utilisez \`getCause()\` ou \`exceptionally\`.
:::

:::exam À retenir
- \`newFixedThreadPool(n)\`, \`newCachedThreadPool\`, \`newSingleThreadExecutor\` ; toujours **fermer** le pool (\`shutdown\`, \`awaitTermination\`, \`shutdownNow\`).
- \`submit(Callable<V>)\` → \`Future<V>\` ; \`Future.get()\` bloque et enveloppe l’exception dans \`ExecutionException\` (\`getCause()\`).
- \`invokeAll\` rend les \`Future\` dans l’ordre de soumission.
- \`try-with-resources\` sur un \`ExecutorService\` : Java 19+ uniquement (pas en Java 17).
- \`CompletableFuture\` : \`supplyAsync\`, \`thenApply\` (transformation), \`thenCompose\` (enchaînement), \`thenCombine\` (deux sources), \`exceptionally\`, \`join\`.
:::`,
      examples: [
        {
          id: 'ch6-executors-demo',
          title: 'Callable/Future dans un pool fixe et chaînes CompletableFuture',
          code: `import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        ExecutorService pool = Executors.newFixedThreadPool(3);
        try {
            List<Future<Integer>> futurs = new ArrayList<>();
            for (int n = 1; n <= 6; n++) {
                final int valeur = n;
                Callable<Integer> tache = () -> {
                    int somme = 0;
                    for (int i = 1; i <= valeur; i++) somme += i;
                    return somme;
                };
                futurs.add(pool.submit(tache));
            }

            List<Integer> resultats = new ArrayList<>();
            for (Future<Integer> f : futurs) {
                resultats.add(f.get());   // ordre des Future = ordre de soumission
            }
            System.out.println("Sommes (ordre de soumission) : " + resultats);
            Collections.sort(resultats);
            System.out.println("Sommes triées : " + resultats);
            System.out.println("Pool fixe de 3 threads, tâches soumises : " + futurs.size());
        } catch (ExecutionException e) {
            System.out.println("Échec d'une tâche : " + e.getCause().getMessage());
        } finally {
            pool.shutdown();
        }

        CompletableFuture<String> chaine = CompletableFuture
                .supplyAsync(() -> 5)
                .thenApply(n -> n * 2)
                .thenApply(n -> "valeur=" + n);
        System.out.println("thenApply : " + chaine.join());

        CompletableFuture<Integer> a = CompletableFuture.supplyAsync(() -> 10);
        CompletableFuture<Integer> b = CompletableFuture.supplyAsync(() -> 32);
        System.out.println("thenCombine : " + a.thenCombine(b, Integer::sum).join());

        String compose = CompletableFuture.supplyAsync(() -> 3)
                .thenCompose(n -> CompletableFuture.supplyAsync(() -> "trois x 2 = " + (n * 2)))
                .join();
        System.out.println("thenCompose : " + compose);

        String echec = CompletableFuture.<Integer>supplyAsync(() -> {
                    throw new IllegalStateException("panne simulée");
                })
                .handle((valeur, ex) -> ex == null
                        ? "succès : " + valeur
                        : "récupéré : " + ex.getCause().getMessage())
                .join();
        System.out.println("exceptionally : " + echec);
    }
}
`,
          expected: `Sommes (ordre de soumission) : [1, 3, 6, 10, 15, 21]
Sommes triées : [1, 3, 6, 10, 15, 21]
Pool fixe de 3 threads, tâches soumises : 6
thenApply : valeur=10
thenCombine : 42
thenCompose : trois x 2 = 6
exceptionally : récupéré : panne simulée
`,
          note: 'Les `Future` sont lus dans l’ordre de soumission, puis triés explicitement : la sortie ne dépend pas de l’ordre d’achèvement des tâches. `thenApply` transforme, `thenCompose` enchaîne un nouveau `CompletableFuture`, `thenCombine` fusionne deux sources et `handle` traite succès comme échec (ici le repli exploite la cause de l’exception).'
        }
      ]
    },
    {
      id: 'ch6-concurrence-utils',
      title: 'Classes concurrentes et interblocage (deadlock)',
      content: `## Variables atomiques et CAS

Le paquet \`java.util.concurrent.atomic\` fournit des variables dont les opérations sont atomiques. La brique de base est le **CAS** (*compare-and-swap*) : comparer la valeur d’une case mémoire à une valeur attendue et ne la remplacer que si elles sont égales, atomiquement au niveau du processeur.

| Classe | Rôle |
|---|---|
| \`AtomicInteger\`, \`AtomicLong\` | Entier / long avec opérations atomiques (\`incrementAndGet\`, \`addAndGet\`, \`getAndSet\`, \`compareAndSet\`) |
| \`AtomicBoolean\` | Drapeau atomique (\`compareAndSet(false, true)\` pour un verrouillage unique) |
| \`AtomicReference<V>\` | Référence mise à jour atomiquement (\`compareAndSet\`, \`updateAndGet\`, \`accumulateAndGet\`) |
| \`LongAdder\`, \`DoubleAdder\` | Compteurs segmentés : très rapides en écriture concurrente, \`sum()\` agrège |
| \`AtomicStampedReference\`, \`AtomicMarkableReference\` | Référence + version pour éviter le problème **ABA** |

\`\`\`java
AtomicInteger compteur = new AtomicInteger(0);
boolean modifie = compteur.compareAndSet(0, 1);       // true  → valeur 1
boolean echec   = compteur.compareAndSet(0, 99);      // false → reste 1
int nouveau     = compteur.updateAndGet(x -> x * 10); // 10
\`\`\`

\`AtomicInteger.incrementAndGet()\` est équivalent à une boucle CAS : si un autre thread a modifié la valeur entre-temps, la comparaison échoue et l’opération est retentée. Sous très forte contention, ces échecs répétés coûtent cher d’où \`LongAdder\`.

## Collections concurrentes

| Collection | Caractéristiques |
|---|---|
| \`ConcurrentHashMap<K,V>\` | Table de hachage **thread-safe** sans verrou global (verrous par compartiment, lectures sans verrou) ; **refuse \`null\`** (clé et valeur) ; opérations composées atomiques |
| \`ConcurrentLinkedQueue<E>\` | File FIFO **non bornée**, sans verrou (algorithme de Michael-Scott), \`offer\`/\`poll\`/\`peek\` |
| \`ConcurrentLinkedDeque<E>\` | Double extrémité non bornée sans verrou |
| \`CopyOnWriteArrayList<E>\` / \`CopyOnWriteArraySet<E>\` | Toute écriture **copie** le tableau ; parcours sans \`ConcurrentModificationException\`, idéal si lectures ≫ écritures |
| \`ArrayBlockingQueue\`, \`LinkedBlockingQueue\`, etc. | Files bloquantes (sujet précédent) |

### Méthodes atomiques de \`ConcurrentHashMap\`

\`\`\`java
cache.putIfAbsent(cle, valeur);                       // n'écrase pas une clé existante
cache.computeIfAbsent(cle, k -> new LongAdder());     // crée si absent, atomiquement
cache.merge(cle, 1, Integer::sum);                    // ajoute / met à jour atomiquement
cache.compute(cle, (k, v) -> v == null ? 1 : v + 1);
cache.getOrDefault(cle, 0);
\`\`\`

### \`Collections.synchronizedXxx\` vs collections concurrentes

\`\`\`java
List<String> liste = Collections.synchronizedList(new ArrayList<>());
Map<String, Integer> map = Collections.synchronizedMap(new HashMap<>());
\`\`\`

| Critère | \`Collections.synchronizedList(...)\` | \`CopyOnWriteArrayList\` / \`ConcurrentHashMap\` |
|---|---|---|
| Mécanisme | **Un seul verrou** sur toute la collection | Verrous fins, copies, CAS |
| Lecture concurrente | Bloquée pendant toute écriture | **Non bloquante** |
| Itération | **Doit être** entourée de \`synchronized (liste)\` | Itération sur un instantané, sans verrou |
| Opérations composées (\`if !contains then add\`) | Non atomiques → verrou externe requis | \`putIfAbsent\`, \`computeIfAbsent\` atomiques |
| \`null\` | Autorisé selon la collection sous-jacente | Refusé par \`ConcurrentHashMap\` |
| Usage typique | Protéger une collection **opaque** à la concurrence | Accès concurrent fréquent |

:::piege \`synchronizedList\` et l’itération
Même une liste synchronisée lève \`ConcurrentModificationException\` si un autre thread la modifie pendant un \`for-each\`, car l’itérateur n’est pas synchronisé. Il faut :
\`\`\`java
synchronized (liste) {
    for (String s : liste) { /* ... */ }
}
\`\`\`
:::

## Outils de coordination

### \`CountDownLatch\` — attendre N événements (usage unique)

Un compteur initialisé à \`n\` ; chaque thread fait \`countDown()\` en terminant ; les threads qui attendent font \`await()\`. Le compteur ne peut **pas** être réinitialisé.

\`\`\`java
CountDownLatch pret = new CountDownLatch(3);
// dans 3 threads : pret.countDown();
pret.await();                       // bloque jusqu'à 0
pret.await(2, TimeUnit.SECONDS);    // avec délai, renvoie false si temps écoulé
\`\`\`

### \`CyclicBarrier\` — rendez-vous de N threads (réutilisable)

Les threads s’arrêtent à \`await()\` jusqu’à ce que tous les \`n\` soient arrivés, puis repartent ensemble. La barrière est **réinitialisée** après chaque passage (d’où « cyclique »). Un \`Runnable\` optionnel (action de barrière) s’exécute une fois, sur le dernier thread arrivé, avant la libération des autres.

\`\`\`java
CyclicBarrier barriere = new CyclicBarrier(4, () -> System.out.println("Tous prêts !"));
barriere.await();   // lève BrokenBarrierException si la barrière est cassée
\`\`\`

### \`Semaphore\` — limiter l’accès à N permis

Un sémaphore contient un nombre de **permis**. \`acquire()\` en prend un (bloque si 0), \`release()\` en rend un. Usages : limiter les connexions simultanées, le nombre de téléchargements concurrents. Un sémaphore initialisé à 1 se comporte comme un mutex (mais non réentrant et sans notion de propriétaire).

\`\`\`java
Semaphore connexions = new Semaphore(5);
connexions.acquire();
try { utiliserRessource(); } finally { connexions.release(); }
\`\`\`

### \`Exchanger\` (mention)

\`Exchanger<V>\` permet à **deux** threads de s’échanger un objet à un point de rendez-vous : chacun appelle \`exchange(monObjet)\` et reçoit l’objet de l’autre (bloque jusqu’à ce que le partenaire arrive). Utile pour des pipelines de traitement par paires.

### Comparaison

| Outil | Réutilisable | Nombre de participants | Rôle |
|---|---|---|---|
| \`CountDownLatch\` | Non | 1 ou plusieurs attendant N | Attendre N tâches |
| \`CyclicBarrier\` | **Oui** | Exactement N | Rendez-vous synchronisé périodique |
| \`Semaphore\` | Oui | Tous ceux qui demandent un permis | Limiter la concurrence |
| \`Exchanger\` | Oui | Exactement 2 | Échanger une donnée |

## Interblocage (deadlock)

Un **interblocage** se produit quand des threads s’attendent mutuellement en détenant chacun un verrou que l’autre veut acquérir. Les **quatre conditions de Coffman**, toutes nécessaires :

1. **Exclusion mutuelle** : une ressource n’est détenue que par un seul thread à la fois.
2. **Détention et attente** (*hold and wait*) : un thread détient une ressource et en attend une autre.
3. **Pas de préemption** : une ressource ne peut être retirée de force à son détenteur.
4. **Attente circulaire** : il existe un cycle de threads qui attendent chacun une ressource détenue par le suivant.

\`\`\`diagram
  Thread T1 détient verrou A ──attend──▶ verrou B (détenu par T2)
       ▲                                            │
       │                                            ▼
  Thread T2 détient verrou B ──attend──▶ verrou A (détenu par T1)
                    cycle = interblocage
\`\`\`

Interblocage classique (ordre de verrouillage inversé) :

\`\`\`java
// T1 : synchronized (a) { synchronized (b) { ... } }
// T2 : synchronized (b) { synchronized (a) { ... } }
void virer(Compte source, Compte cible, int montant) {
    synchronized (source) {
        synchronized (cible) { /* ... */ }
    }
}
// virement(A, B) et virement(B, A) simultanés → deadlock possible
\`\`\`

### Prévention

- **Ordre global de verrouillage** : tous les threads acquièrent les verrous dans le **même ordre** (ex. par \`id\` croissant du compte). Supprime l’attente circulaire.
- **\`tryLock\` avec délai** : si le second verrou n’est pas obtenu, relâcher le premier et réessayer (ou abandonner) → casse « détention et attente ».
- **Éviter les verrous imbriqués** ; ne jamais rappeler du code externe (callback, méthode surchargeable) en détenant un verrou (*open call*).
- **Immutabilité et absence d’état partagé** ; réduire la durée de détention ; un verrou par ressource logique.
- **Détection** : \`jstack <pid>\` (ou \`jcmd <pid> Thread.print\`) affiche les piles et signale \`Found one Java-level deadlock\` ; \`ThreadMXBean.findDeadlockedThreads()\` (paquet \`java.lang.management\`) permet une détection programmatique.

:::exam Ce qu’il faut savoir
- \`compareAndSet(attendu, nouveau)\` : écrit seulement si la valeur courante est égale à \`attendu\`.
- \`ConcurrentHashMap\` : \`computeIfAbsent\`, \`putIfAbsent\`, \`merge\` atomiques ; pas de \`null\`.
- \`Collections.synchronizedList\` : un seul verrou, itération à synchroniser manuellement.
- \`CountDownLatch\` non réutilisable / \`CyclicBarrier\` réutilisable / \`Semaphore\` à permis / \`Exchanger\` pour deux threads.
- Deadlock = 4 conditions de Coffman ; prévention par **ordre global des verrous**, \`tryLock\` avec délai, pas de verrous imbriqués. \`jstack\` pour diagnostiquer.
:::`,
      examples: [
        {
          id: 'ch6-concurrence-utils-demo',
          title: 'CountDownLatch, AtomicInteger, LongAdder et ConcurrentHashMap',
          code: `import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.LongAdder;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        String[] releves = {"rabat", "fes", "rabat", "tanger", "fes", "rabat", "fes", "tanger"};
        int nbOuvriers = 4;
        int parOuvrier = releves.length / nbOuvriers;

        ConcurrentHashMap<String, LongAdder> compteurs = new ConcurrentHashMap<>();
        AtomicInteger totalTraite = new AtomicInteger();
        CountDownLatch prets = new CountDownLatch(nbOuvriers);
        CountDownLatch depart = new CountDownLatch(1);
        CountDownLatch fini = new CountDownLatch(nbOuvriers);

        ExecutorService pool = Executors.newFixedThreadPool(nbOuvriers);
        try {
            for (int w = 0; w < nbOuvriers; w++) {
                final int debut = w * parOuvrier;
                final int fin = debut + parOuvrier;
                pool.submit(() -> {
                    prets.countDown();
                    try {
                        depart.await();
                        for (int i = debut; i < fin; i++) {
                            compteurs.computeIfAbsent(releves[i], k -> new LongAdder()).increment();
                            totalTraite.incrementAndGet();
                        }
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    } finally {
                        fini.countDown();
                    }
                });
            }

            prets.await();
            System.out.println("Ouvriers prêts : " + nbOuvriers);
            depart.countDown();
            fini.await();
        } finally {
            pool.shutdown();
            if (!pool.awaitTermination(5, TimeUnit.SECONDS)) {
                pool.shutdownNow();
            }
        }

        System.out.println("Relevés traités : " + totalTraite.get());
        Map<String, Long> resume = new TreeMap<>();
        for (Map.Entry<String, LongAdder> e : compteurs.entrySet()) {
            resume.put(e.getKey(), e.getValue().sum());
        }
        for (Map.Entry<String, Long> e : resume.entrySet()) {
            System.out.println("  " + e.getKey() + " : " + e.getValue());
        }

        AtomicInteger compteur = new AtomicInteger(10);
        boolean ok = compteur.compareAndSet(10, 11);
        boolean echec = compteur.compareAndSet(10, 99);
        System.out.println("CAS réussi : " + ok + " -> " + compteur.get() + " ; second CAS : " + echec + " -> " + compteur.get());
    }
}
`,
          expected: `Ouvriers prêts : 4
Relevés traités : 8
  fes : 3
  rabat : 3
  tanger : 2
CAS réussi : true -> 11 ; second CAS : false -> 11
`,
          note: 'Les latches orchestrent le départ et la fin ; `computeIfAbsent` + `LongAdder` comptent sans verrou applicatif. Le `TreeMap` trie les clés avant affichage : la sortie ne dépend pas de l’ordre de hachage de `ConcurrentHashMap`. Le second `compareAndSet` échoue car la valeur n’est plus 10.'
        }
      ]
    }
  ]
});
