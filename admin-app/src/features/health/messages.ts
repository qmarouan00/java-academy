import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    w1: "1 heure", w24: "24 heures", w168: "7 jours", allLevels: "Tous niveaux", crash: "Crash", error: "Erreur", warn: "Avertissement",
    matrixUnavailable: "Matrice indisponible.", reportUnavailable: "Rapport indisponible.", endpoint: "Point d'accès", endpoints: "Points d'accès",
    endpointsHint: "Volume, erreurs et latences (p50 / p95 / p99)", requests: "Requêtes", date: "Date", level: "Niveau", message: "Message", source: "Source",
    serverHealth: "Santé du serveur", uptime: "Disponibilité", online: "en ligne", offline: "hors ligne", over: (w: string) => `sur ${w}`, errors5xx: "Erreurs 5xx",
    responses: (n: string) => `${n} réponses`, worstP95: "Pire p95", hostMemory: "Mémoire hôte", mb: "Mo", window: "Fenêtre", noRequest: "Aucune requête",
    noRequestHint: "Aucun trafic API sur cette fenêtre.", errorLog: "Journal des erreurs", entries: (n: string) => `${n} entrée(s)`, errorsLabel: "Erreurs",
    noError: "Aucune erreur", noErrorHint: "Les crashs, réponses 5xx et erreurs serveur apparaîtront ici.", id: "Identifiant", stack: "Pile d'appels",
    // server overview
    glance: "Le serveur en un coup d'œil", hostLine: (cpus: number, mem: string, node: string) => `${cpus} processeurs · ${mem} Mo de mémoire · Node ${node}`,
    components: "État des composants", platform: "Plateforme", onlineFor: (d: string) => `En ligne · ${d}`, offlineTile: "Hors ligne", java: "Exécution Java",
    unavailable: "Indisponible", unknown: "Inconnu", lsp: "Serveur de langage", sessions: (a: number, b: number) => `${a}/${b} sessions`, sql: "Moteur SQL",
    services: "Services", activeOf: (a: number, b: number) => `${a}/${b} actifs`, memory: "Mémoire", used: (p: number) => `${p} % utilisée`,
    memoryAria: (a: string, o: string, f: string) => `Learn Academy ${a} Mo, autres programmes ${o} Mo, libre ${f} Mo`, app: "Learn Academy", others: "Autres programmes", free: "Libre",
    cpu: "Charge processeur", ofCores: (n: number) => `% des ${n} cœurs`, loadOver: (l: string) => `Charge sur ${l}`, data: "Données :", dataFiles: "Fichiers de données", ko: "Ko",
  },
  en: {
    w1: "1 hour", w24: "24 hours", w168: "7 days", allLevels: "All levels", crash: "Crash", error: "Error", warn: "Warning",
    matrixUnavailable: "Matrix unavailable.", reportUnavailable: "Report unavailable.", endpoint: "Endpoint", endpoints: "Endpoints",
    endpointsHint: "Volume, errors and latency (p50 / p95 / p99)", requests: "Requests", date: "Date", level: "Level", message: "Message", source: "Source",
    serverHealth: "Server health", uptime: "Uptime", online: "online", offline: "offline", over: (w: string) => `over ${w}`, errors5xx: "5xx errors",
    responses: (n: string) => `${n} responses`, worstP95: "Worst p95", hostMemory: "Host memory", mb: "MB", window: "Window", noRequest: "No requests",
    noRequestHint: "No API traffic in this window.", errorLog: "Error log", entries: (n: string) => `${n} entries`, errorsLabel: "Errors",
    noError: "No errors", noErrorHint: "Crashes, 5xx responses and server errors will show up here.", id: "ID", stack: "Stack trace",
    glance: "Server at a glance", hostLine: (cpus: number, mem: string, node: string) => `${cpus} CPUs · ${mem} MB memory · Node ${node}`,
    components: "Component status", platform: "Platform", onlineFor: (d: string) => `Online · ${d}`, offlineTile: "Offline", java: "Java runtime",
    unavailable: "Unavailable", unknown: "Unknown", lsp: "Language server", sessions: (a: number, b: number) => `${a}/${b} sessions`, sql: "SQL engine",
    services: "Services", activeOf: (a: number, b: number) => `${a}/${b} active`, memory: "Memory", used: (p: number) => `${p} % used`,
    memoryAria: (a: string, o: string, f: string) => `Learn Academy ${a} MB, other programs ${o} MB, free ${f} MB`, app: "Learn Academy", others: "Other programs", free: "Free",
    cpu: "CPU load", ofCores: (n: number) => `% of ${n} cores`, loadOver: (l: string) => `Load over ${l}`, data: "Data:", dataFiles: "Data files", ko: "KB",
  },
});
