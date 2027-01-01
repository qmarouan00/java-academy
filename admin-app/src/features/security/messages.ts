import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    secUnavailable: "Sécurité indisponible.", trafficUnavailable: "Trafic indisponible.", ip: "Adresse IP", failures: "Échecs", events: "Événements", last: "Dernier",
    requests: "Requêtes", accounts: "Comptes", activeDays: "Jours actifs", passages: "Passages", date: "Date", event: "Événement", account: "Compte", ipShort: "IP",
    result: "Résultat", succeeded: "réussi", refused: "refusé", indicators: "Indicateurs de sécurité", suspicious: "IP suspectes", failedOtp: "Codes OTP échoués",
    rateLimited: "Requêtes limitées", blockedHits: "Tentatives bloquées", suspiciousHint: "Au moins 3 échecs de connexion, limitations ou blocages",
    noSuspicious: "Aucune IP suspecte", noSuspiciousHint: "Rien d'anormal sur la période.", perIp: "Trafic par adresse IP", perIpShort: "Trafic par IP",
    perIpHint: "Empreintes anonymisées ; étiquetez celles que vous reconnaissez", noTraffic: "Aucun trafic", auth: "Connexions et authentification",
    authHint: "Les 80 événements les plus récents", authLabel: "Événements d'authentification", noEvent: "Aucun événement",
    // ip actions
    blockIp: (h: string) => `Bloquer l'IP ${h}`, blockTitle: "Bloquer cette adresse IP ?", blockDesc: (h: string) => `Toutes les requêtes venant de ${h} seront refusées.`,
    block: "Bloquer", blockedReason: "Bloquée depuis Sécurité", blocked: "IP bloquée", labelIp: (h: string) => `Étiqueter l'IP ${h}`, labelTitle: "Étiqueter une adresse IP",
    labelDescA: "Un nom lisible pour", labelDescB: "(visible dans toute la console).", labelField: "Étiquette", labelPlaceholder: "ex. Université", remove: "Retirer", save: "Enregistrer",
    labelSaved: "Étiquette enregistrée", labelRemoved: "Étiquette retirée", presets: ["Université", "Cybercafé", "Bot", "Équipe", "VPN"],
  },
  en: {
    secUnavailable: "Security unavailable.", trafficUnavailable: "Traffic unavailable.", ip: "IP address", failures: "Failures", events: "Events", last: "Last",
    requests: "Requests", accounts: "Accounts", activeDays: "Active days", passages: "Visits", date: "Date", event: "Event", account: "Account", ipShort: "IP",
    result: "Result", succeeded: "succeeded", refused: "refused", indicators: "Security indicators", suspicious: "Suspicious IPs", failedOtp: "Failed OTP codes",
    rateLimited: "Rate-limited requests", blockedHits: "Blocked attempts", suspiciousHint: "At least 3 failed sign-ins, rate limits or blocks",
    noSuspicious: "No suspicious IPs", noSuspiciousHint: "Nothing unusual in the period.", perIp: "Traffic per IP address", perIpShort: "Traffic per IP",
    perIpHint: "Anonymised fingerprints; label the ones you recognise", noTraffic: "No traffic", auth: "Sign-ins and authentication",
    authHint: "The 80 most recent events", authLabel: "Authentication events", noEvent: "No events",
    blockIp: (h: string) => `Block IP ${h}`, blockTitle: "Block this IP address?", blockDesc: (h: string) => `Every request from ${h} will be refused.`,
    block: "Block", blockedReason: "Blocked from Security", blocked: "IP blocked", labelIp: (h: string) => `Label IP ${h}`, labelTitle: "Label an IP address",
    labelDescA: "A readable name for", labelDescB: "(visible across the console).", labelField: "Label", labelPlaceholder: "e.g. University", remove: "Remove", save: "Save",
    labelSaved: "Label saved", labelRemoved: "Label removed", presets: ["University", "Internet café", "Bot", "Team", "VPN"],
  },
});
