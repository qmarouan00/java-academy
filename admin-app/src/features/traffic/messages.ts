import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    requests: "Requêtes", visitors: "Visiteurs", allMethods: "Toutes méthodes", allStatuses: "Tous statuts", s2: "2xx succès", s3: "3xx redirection", s4: "4xx client", s5: "5xx serveur",
    statsUnavailable: "Statistiques indisponibles.", trafficUnavailable: "Trafic indisponible.", time: "Heure", request: "Requête", status: "Statut", visitor: "Visiteur",
    verified: "vérifié", guest: "invité", place: "Lieu", duration: "Durée", indicators: "Indicateurs de trafic", uniqueVisitors: "Visiteurs uniques",
    sinceStart: (n: string) => `${n} depuis le début`, pageviews: "Pages vues", errorRate: "Taux d'erreur", errorResponses: (n: string) => `${n} réponses 4xx/5xx`,
    evolution: "Évolution", requestsAndVisitors: "Requêtes et visiteurs", httpStatuses: "Statuts HTTP", statuses: "Statuts", routes: "Routes", countries: "Pays",
    req: "req.", recent: "Dernières requêtes", recentHint: "Les 200 plus récentes de la période", method: "Méthode", noRequest: "Aucune requête",
    noRequestHint: "Aucune requête ne correspond à ces filtres.", cities: "Villes",
  },
  en: {
    requests: "Requests", visitors: "Visitors", allMethods: "All methods", allStatuses: "All statuses", s2: "2xx success", s3: "3xx redirect", s4: "4xx client", s5: "5xx server",
    statsUnavailable: "Statistics unavailable.", trafficUnavailable: "Traffic unavailable.", time: "Time", request: "Request", status: "Status", visitor: "Visitor",
    verified: "verified", guest: "guest", place: "Location", duration: "Duration", indicators: "Traffic indicators", uniqueVisitors: "Unique visitors",
    sinceStart: (n: string) => `${n} all time`, pageviews: "Page views", errorRate: "Error rate", errorResponses: (n: string) => `${n} 4xx/5xx responses`,
    evolution: "Trend", requestsAndVisitors: "Requests and visitors", httpStatuses: "HTTP statuses", statuses: "Statuses", routes: "Routes", countries: "Countries",
    req: "req.", recent: "Latest requests", recentHint: "The 200 most recent in the period", method: "Method", noRequest: "No requests",
    noRequestHint: "No request matches these filters.", cities: "Cities",
  },
});
