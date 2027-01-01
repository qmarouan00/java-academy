import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    unavailable: "Présence indisponible.", visitor: "Visiteur", guest: "Invité", idle: "inactif", active: "actif", page: "Page", place: "Lieu",
    session: "Session", idleCol: "Inactif", visits: "Visites", presence: "Présence", onlineNow: "En ligne maintenant",
    lastMinutes: (n: number) => `activité des ${n} dernières minutes`, verifiedAccounts: "Comptes vérifiés", guests: (n: string) => `${n} invités`,
    activePages: "Pages actives", countries: "Pays", onlineVisitors: "Visiteurs en ligne", refreshedEvery: "Actualisé toutes les 10 secondes",
    nobody: "Personne en ligne", nobodyHint: "Les visiteurs actifs des dernières minutes apparaissent ici.", byPage: "Par page", byCountry: "Par pays",
  },
  en: {
    unavailable: "Presence unavailable.", visitor: "Visitor", guest: "Guest", idle: "idle", active: "active", page: "Page", place: "Location",
    session: "Session", idleCol: "Idle", visits: "Visits", presence: "Presence", onlineNow: "Online now",
    lastMinutes: (n: number) => `activity in the last ${n} minutes`, verifiedAccounts: "Verified accounts", guests: (n: string) => `${n} guests`,
    activePages: "Active pages", countries: "Countries", onlineVisitors: "Visitors online", refreshedEvery: "Refreshed every 10 seconds",
    nobody: "Nobody online", nobodyHint: "Visitors active in the last minutes show up here.", byPage: "By page", byCountry: "By country",
  },
});
