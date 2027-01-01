import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    features: "Fonctionnalités", ai: "Intelligence artificielle", events: "Événements", failures: "Échecs", statsUnavailable: "Statistiques indisponibles.",
    noEvents: "Aucun événement sur la période", noEventsHint: "Les statistiques apparaissent quand les étudiants utilisent le Studio et les cours.",
    feature: "Fonctionnalité", page: "Page", uses: "Usages", users: "Utilisateurs", avgDuration: "Durée moy.", lastUse: "Dernier usage", topic: "Sujet", course: "Cours",
    views: "Vues", completed: "Terminés", rate: "Taux", periodUsage: "Utilisation sur la période", activeUsers: "Utilisateurs actifs", failureRate: "Taux d'échec",
    failuresCount: (n: string) => `${n} échecs`, perDay: "Activité par jour", eventsPerDay: "Événements par jour", sortHint: "Cliquer sur un en-tête pour trier",
    topics: "Sujets de cours", mostViewed: "Les plus consultés", topicsLabel: "Sujets", noData: "Aucune donnée.", zeroHits: "Recherches sans résultat",
    zeroHitsHint: "Contenu cherché mais introuvable", noZeroHits: "Aucune recherche infructueuse.", perPage: "Activité par page", captures: "Captures PDF et schémas",
    calls: "Appels", aiUnavailable: "Consommation IA indisponible.", noCalls: "Aucun appel IA sur la période", noCallsHint: "La consommation du tuteur et de l'assistant apparaîtra ici.",
    aiUsage: "Consommation IA", keys: (a: string, b: string) => `${a} clé perso · ${b} clé serveur`, retries: (n: string) => `${n} relances`, tokens: "Jetons",
    tokensSplit: (a: string, b: string) => `${a} entrée · ${b} sortie`, avgLatency: "Latence moyenne", callsPerDay: "Appels par jour", aiCallsPerDay: "Appels IA par jour",
    byModel: "Par modèle", bySource: "Par source", tokensWord: "jetons",
  },
  en: {
    features: "Features", ai: "Artificial intelligence", events: "Events", failures: "Failures", statsUnavailable: "Statistics unavailable.",
    noEvents: "No events in the period", noEventsHint: "Statistics appear when students use the Studio and the courses.",
    feature: "Feature", page: "Page", uses: "Uses", users: "Users", avgDuration: "Avg. duration", lastUse: "Last use", topic: "Topic", course: "Course",
    views: "Views", completed: "Completed", rate: "Rate", periodUsage: "Usage over the period", activeUsers: "Active users", failureRate: "Failure rate",
    failuresCount: (n: string) => `${n} failures`, perDay: "Activity per day", eventsPerDay: "Events per day", sortHint: "Click a header to sort",
    topics: "Course topics", mostViewed: "Most viewed", topicsLabel: "Topics", noData: "No data.", zeroHits: "Searches without results",
    zeroHitsHint: "Content searched for but not found", noZeroHits: "No unsuccessful searches.", perPage: "Activity per page", captures: "PDF captures and diagrams",
    calls: "Calls", aiUnavailable: "AI usage unavailable.", noCalls: "No AI calls in the period", noCallsHint: "Tutor and assistant usage will show up here.",
    aiUsage: "AI usage", keys: (a: string, b: string) => `${a} own key · ${b} server key`, retries: (n: string) => `${n} retries`, tokens: "Tokens",
    tokensSplit: (a: string, b: string) => `${a} input · ${b} output`, avgLatency: "Average latency", callsPerDay: "Calls per day", aiCallsPerDay: "AI calls per day",
    byModel: "By model", bySource: "By source", tokensWord: "tokens",
  },
});
