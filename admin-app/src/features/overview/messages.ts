import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    requests: "Requêtes", visitors: "Visiteurs", unavailable: "Données indisponibles.", statsUnavailable: "Statistiques indisponibles.",
    indicators: "Indicateurs de la période", pageviews: "Pages vues", uniqueVisitors: "Visiteurs uniques", inError: (p: string) => `${p} en erreur`,
    reviews: "Avis", average: (v: string) => `moyenne ${v} / 5`, noneInPeriod: "aucun sur la période", online: "En ligne", overMinutes: (n: number) => `sur ${n} min · voir`,
    uptime: "Disponibilité", up: "en ligne", down: "hors ligne", traffic: "Trafic", trafficPeriod: "Trafic sur la période", peak: "Pic :", requestsWord: "requêtes", total: "Total :",
    watch: "À surveiller", activeAlerts: (n: number) => `${n} alerte(s) active(s)`, noAlerts: "Aucune alerte active", manage: "Gérer", allGood: "Tout fonctionne normalement.",
    serviceHealth: "Santé des services", unavailableShort: "indisponible", blocked: "Bloqués", emails: "e-mails", periodReviews: "Avis de la période", seeAll: "Tout voir",
    noReviews: "Aucun avis sur la période.", pages: "Pages", requestsPerPage: "Requêtes par page sur la période", countries: "Pays", visitorsPerCountry: "Visiteurs par pays",
    adminActivity: "Activité d'administration", log: "Journal", noActions: "Aucune action récente.", lastActions: "Dernières actions",
  },
  en: {
    requests: "Requests", visitors: "Visitors", unavailable: "Data unavailable.", statsUnavailable: "Statistics unavailable.",
    indicators: "Period indicators", pageviews: "Page views", uniqueVisitors: "Unique visitors", inError: (p: string) => `${p} errors`,
    reviews: "Reviews", average: (v: string) => `average ${v} / 5`, noneInPeriod: "none in the period", online: "Online", overMinutes: (n: number) => `over ${n} min · view`,
    uptime: "Uptime", up: "online", down: "offline", traffic: "Traffic", trafficPeriod: "Traffic over the period", peak: "Peak:", requestsWord: "requests", total: "Total:",
    watch: "Watch list", activeAlerts: (n: number) => `${n} active alert(s)`, noAlerts: "No active alerts", manage: "Manage", allGood: "Everything is running normally.",
    serviceHealth: "Service health", unavailableShort: "unavailable", blocked: "Blocked", emails: "emails", periodReviews: "Reviews in the period", seeAll: "See all",
    noReviews: "No reviews in the period.", pages: "Pages", requestsPerPage: "Requests per page over the period", countries: "Countries", visitorsPerCountry: "Visitors per country",
    adminActivity: "Admin activity", log: "Log", noActions: "No recent actions.", lastActions: "Latest actions",
  },
});
