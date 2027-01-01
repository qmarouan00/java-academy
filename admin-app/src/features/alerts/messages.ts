import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    unavailable: "Alertes indisponibles.", active: "Alertes actives", inProgress: (n: number) => `${n} en cours`, none: "Aucune alerte en cours", allGood: "Tout fonctionne normalement.",
    saved: "Alertes enregistrées", testSent: "Notification de test envoyée", notification: "Notification", notificationHint: "Un webhook (Discord, Slack…) reçoit les alertes critiques.",
    sending: "Envoi", sendCritical: "Envoyer les alertes critiques", webhookUrl: "URL du webhook", saveFirst: "Enregistrez d'abord", test: "Tester", frequency: "Fréquence",
    cooldown: "Délai minimum entre deux envois", thresholds: "Seuils de déclenchement", thresholdsHint: "Une alerte apparaît quand la valeur dépasse le seuil.", saveAlerts: "Enregistrer les alertes",
    t5xx: "Erreurs serveur (5xx)", t5xxHint: "Part des requêtes en erreur", tRam: "Mémoire de l'hôte", tRamHint: "Mémoire utilisée sur la machine", tMysql: "Échecs MySQL", tMysqlHint: "Requêtes MySQL qui échouent",
    tOtp: "Codes OTP échoués", tOtpHint: "Sur 24 heures", tStorage: "Stockage des données", tStorageHint: "Taille totale des fichiers", mb: "Mo",
  },
  en: {
    unavailable: "Alerts unavailable.", active: "Active alerts", inProgress: (n: number) => `${n} ongoing`, none: "No ongoing alert", allGood: "Everything is running normally.",
    saved: "Alerts saved", testSent: "Test notification sent", notification: "Notification", notificationHint: "A webhook (Discord, Slack…) receives critical alerts.",
    sending: "Sending", sendCritical: "Send critical alerts", webhookUrl: "Webhook URL", saveFirst: "Save first", test: "Test", frequency: "Frequency",
    cooldown: "Minimum delay between two sends", thresholds: "Trigger thresholds", thresholdsHint: "An alert appears when the value exceeds the threshold.", saveAlerts: "Save alerts",
    t5xx: "Server errors (5xx)", t5xxHint: "Share of failed requests", tRam: "Host memory", tRamHint: "Memory used on the machine", tMysql: "MySQL failures", tMysqlHint: "Failing MySQL queries",
    tOtp: "Failed OTP codes", tOtpHint: "Over 24 hours", tStorage: "Data storage", tStorageHint: "Total file size", mb: "MB",
  },
});
