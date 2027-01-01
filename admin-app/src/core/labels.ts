import { useMemo } from "react";
import { defineMessages, useMessages } from "./i18n";

/** Shared vocabulary of the platform, in both languages. Use it through useLabels(). */
const LABELS = defineMessages({
  fr: {
    courses: { "java-avance": "Java Avancé", "java-academy": "Java Avancé", "base-de-donnees": "Bases de données", "coo-uml": "COO en UML", "recherche-operationnelle": "Recherche opérationnelle", general: "Général" } as Record<string, string>,
    categories: { content: "Contenu", studio: "Studio / Lab", bug: "Bug", suggestion: "Suggestion", ux: "Interface" } as Record<string, string>,
    pages: { index: "Accueil", java: "Java Avancé", bdd: "Bases de données", uml: "COO en UML", ro: "Recherche opérationnelle", reviews: "Avis", shared: "Commun" } as Record<string, string>,
    auditActions: {
      block_email: "E-mail bloqué", unblock_email: "E-mail débloqué", block_ip: "IP bloquée", unblock_ip: "IP débloquée",
      toggle_flag: "Option modifiée", toggle_service: "Service modifié", delete_review: "Avis supprimé",
      power_on: "Plateforme remise en ligne", power_off: "Plateforme mise hors ligne", update_limits: "Limites modifiées",
      update_platform: "Plateforme modifiée", update_alerts_config: "Alertes modifiées", test_webhook: "Webhook testé",
      export_backup: "Sauvegarde exportée", set_ip_label: "IP étiquetée", clear_ip_label: "Étiquette IP retirée",
      restart_server: "Serveur redémarré", disconnect_user: "Utilisateur déconnecté",
    } as Record<string, string>,
    granularity: { hour: "par heure", day: "par jour", month: "par mois" } as Record<string, string>,
    severity: { critical: "critique", crash: "crash", "5xx": "5xx", error: "erreur", warning: "attention", warn: "attention", info: "info" } as Record<string, string>,
    authEvents: {
      admin_login: "Connexion admin", admin_login_failed: "Échec de connexion admin", admin_logout: "Déconnexion admin",
      otp_sent: "Code envoyé", otp_verified: "Code validé", otp_failed: "Code refusé", rate_limited: "Limite atteinte", blocked: "Tentative bloquée",
    } as Record<string, string>,
  },
  en: {
    courses: { "java-avance": "Advanced Java", "java-academy": "Advanced Java", "base-de-donnees": "Databases", "coo-uml": "OOD with UML", "recherche-operationnelle": "Operations research", general: "General" },
    categories: { content: "Content", studio: "Studio / Lab", bug: "Bug", suggestion: "Suggestion", ux: "Interface" },
    pages: { index: "Home", java: "Advanced Java", bdd: "Databases", uml: "OOD with UML", ro: "Operations research", reviews: "Reviews", shared: "Shared" },
    auditActions: {
      block_email: "Email blocked", unblock_email: "Email unblocked", block_ip: "IP blocked", unblock_ip: "IP unblocked",
      toggle_flag: "Option changed", toggle_service: "Service changed", delete_review: "Review deleted",
      power_on: "Platform back online", power_off: "Platform taken offline", update_limits: "Limits changed",
      update_platform: "Platform changed", update_alerts_config: "Alerts changed", test_webhook: "Webhook tested",
      export_backup: "Backup exported", set_ip_label: "IP labelled", clear_ip_label: "IP label removed",
      restart_server: "Server restarted", disconnect_user: "User disconnected",
    },
    granularity: { hour: "per hour", day: "per day", month: "per month" },
    severity: { critical: "critical", crash: "crash", "5xx": "5xx", error: "error", warning: "warning", warn: "warning", info: "info" },
    authEvents: {
      admin_login: "Admin sign-in", admin_login_failed: "Failed admin sign-in", admin_logout: "Admin sign-out",
      otp_sent: "Code sent", otp_verified: "Code verified", otp_failed: "Code rejected", rate_limited: "Rate limited", blocked: "Blocked attempt",
    },
  },
});

export const SEVERITY_TONE: Record<string, "bad" | "warn" | "info"> = { critical: "bad", crash: "bad", "5xx": "bad", error: "bad", warning: "warn", warn: "warn", info: "info" };

/** Localized label maps + helpers; re-renders on language change. */
export function useLabels() {
  const L = useMessages(LABELS);
  // Memoized per locale so the helpers are stable and safe in dependency arrays.
  return useMemo(() => ({
    ...L,
    /** map[key] with the raw key as fallback. */
    label: (map: Record<string, string>, key: string | undefined) => (key ? map[key] ?? key : "–"),
    auditAction: (a: string) => L.auditActions[a] ?? L.auditActions[a.replace(/^maintenance_/, "")] ?? a.replaceAll("_", " "),
  }), [L]);
}
