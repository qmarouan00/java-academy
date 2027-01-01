import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    walTitle: "Compacter la base analytique", walDesc: "Reporte le journal WAL dans le fichier principal et libère de la place.",
    pruneTitle: "Purger les données brutes anciennes", pruneDesc: "Supprime les événements détaillés anciens en conservant les agrégats journaliers.",
    pruneConfirm: "Les événements détaillés anciens seront supprimés. Les totaux journaliers sont conservés.",
    errorsTitle: "Vider le journal d'erreurs", errorsDesc: "Efface les erreurs serveur enregistrées (les alertes qui en dépendent se réinitialisent).", errorsConfirm: "Le journal d'erreurs sera vidé définitivement.",
    guiTitle: "Vider le cache des JAR Swing", guiDesc: "Supprime les archives compilées du bac à sable Swing ; elles seront recréées à la demande.",
    httpError: (s: number) => `Erreur ${s}`, backupDone: "Sauvegarde téléchargée", taskDone: (t: string) => `${t} : terminé`, backup: "Sauvegarde complète",
    backupDesc: "Avis, utilisateurs, blocages, réglages, limites, statistiques et journal récent dans un fichier JSON.", preparing: "Préparation…", download: "Télécharger la sauvegarde",
    backupNote: "Le fichier contient des données personnelles (e-mails). Conservez-le en lieu sûr.", restart: "Redémarrage",
    restartDesc: "Relance le processus serveur. Les utilisateurs perdent leur connexion quelques secondes.", restartServer: "Redémarrer le serveur", restartTitle: "Redémarrer le serveur ?",
    restartConfirm: "Le service sera indisponible quelques secondes. Cette action est enregistrée dans le journal d'audit.", restartShort: "Redémarrer", restarting: "Redémarrage en cours…",
    maintenance: "Maintenance", maintenanceDesc: "Opérations ponctuelles sur les données du serveur.", maintenanceLegend: "Opérations de maintenance", run: "Lancer",
  },
  en: {
    walTitle: "Compact the analytics database", walDesc: "Moves the WAL journal into the main file and frees space.",
    pruneTitle: "Purge old raw data", pruneDesc: "Deletes old detailed events while keeping the daily totals.",
    pruneConfirm: "Old detailed events will be deleted. Daily totals are kept.",
    errorsTitle: "Clear the error log", errorsDesc: "Erases the recorded server errors (alerts based on them reset).", errorsConfirm: "The error log will be cleared permanently.",
    guiTitle: "Clear the Swing JAR cache", guiDesc: "Deletes the compiled Swing sandbox archives; they are rebuilt on demand.",
    httpError: (s: number) => `Error ${s}`, backupDone: "Backup downloaded", taskDone: (t: string) => `${t}: done`, backup: "Full backup",
    backupDesc: "Reviews, users, blocks, settings, limits, statistics and the recent log in one JSON file.", preparing: "Preparing…", download: "Download the backup",
    backupNote: "The file contains personal data (emails). Keep it somewhere safe.", restart: "Restart",
    restartDesc: "Restarts the server process. Users lose their connection for a few seconds.", restartServer: "Restart the server", restartTitle: "Restart the server?",
    restartConfirm: "The service will be unavailable for a few seconds. This action is recorded in the audit log.", restartShort: "Restart", restarting: "Restarting…",
    maintenance: "Maintenance", maintenanceDesc: "One-off operations on the server data.", maintenanceLegend: "Maintenance operations", run: "Run",
  },
});
