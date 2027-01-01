import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    accounts: "Comptes", blocks: "Blocages",
    allTypes: "Tous les types", verifiedPl: "Vérifiés", guestsPl: "Invités", blockedPl: "Bloqués", flagged: "Signalés", unavailable: "Utilisateurs indisponibles.",
    unblocked: (e: string) => `${e} débloqué`, blocked: (e: string) => `${e} bloqué`, disconnected: (e: string) => `${e} déconnecté`, moderation: "Modération",
    csvName: "utilisateurs", csv: ["E-mail", "Type", "Première visite", "Dernière visite", "Visites", "Avis", "Bloqué"], yes: "oui", no: "non",
    user: "Utilisateur", blockedBadge: "Bloqué", type: "Type", verified: "vérifié", guest: "invité", seen: "Vu", visits: "Visites", reviews: "Avis", signals: "Signaux",
    sharedIp: "IP partagée", ipChanged: "IP changée", of: "sur", searchPlaceholder: "Rechercher un e-mail", search: "Rechercher", byType: "Filtrer par type",
    empty: "Aucun utilisateur", emptyHint: "Aucun compte actif ne correspond à ces filtres et à cette période.", users: "Utilisateurs",
    verifiedAccount: "Compte vérifié", guestAccount: "Invité", disconnect: "Déconnecter", disconnectTitle: "Déconnecter cet utilisateur ?", disconnectDesc: (e: string) => `${e} devra se reconnecter.`,
    unblock: "Débloquer", block: "Bloquer", unblockTitle: "Débloquer cet utilisateur ?", blockTitle: "Bloquer cet utilisateur ?",
    unblockDesc: (e: string) => `${e} retrouvera l'accès.`, blockDesc: (e: string) => `${e} n'aura plus accès à la plateforme.`,
    firstVisit: "Première visite", lastVisit: "Dernière visite", requests: "requêtes", publishedReviews: "Avis publiés", ipAddresses: "Adresses IP", lastIp: "Dernière IP",
    recentActivity: "Activité récente",
    // activity timeline
    activityUnavailable: "Activité indisponible.", reviewItem: (r: number) => `Avis ${r}/5`, noActivity: "Aucune activité enregistrée.", activityLabel: "Activité de l'utilisateur",
    // blocked tab
    blocksUnavailable: "Blocages indisponibles.", noBlocks: "Aucun blocage", noBlocksHint: "Les e-mails et adresses IP bloqués apparaissent ici.",
    ip: "IP", email: "E-mail", value: "Valeur", reason: "Motif", since: "Depuis", unblockQ: "Débloquer ?", regainsAccess: (v: string) => `${v} retrouvera l'accès.`,
  },
  en: {
    accounts: "Accounts", blocks: "Blocks",
    allTypes: "All types", verifiedPl: "Verified", guestsPl: "Guests", blockedPl: "Blocked", flagged: "Flagged", unavailable: "Users unavailable.",
    unblocked: (e: string) => `${e} unblocked`, blocked: (e: string) => `${e} blocked`, disconnected: (e: string) => `${e} disconnected`, moderation: "Moderation",
    csvName: "users", csv: ["Email", "Type", "First visit", "Last visit", "Visits", "Reviews", "Blocked"], yes: "yes", no: "no",
    user: "User", blockedBadge: "Blocked", type: "Type", verified: "verified", guest: "guest", seen: "Seen", visits: "Visits", reviews: "Reviews", signals: "Signals",
    sharedIp: "Shared IP", ipChanged: "IP changed", of: "of", searchPlaceholder: "Search an email", search: "Search", byType: "Filter by type",
    empty: "No users", emptyHint: "No active account matches these filters and this period.", users: "Users",
    verifiedAccount: "Verified account", guestAccount: "Guest", disconnect: "Disconnect", disconnectTitle: "Disconnect this user?", disconnectDesc: (e: string) => `${e} will have to sign in again.`,
    unblock: "Unblock", block: "Block", unblockTitle: "Unblock this user?", blockTitle: "Block this user?",
    unblockDesc: (e: string) => `${e} will regain access.`, blockDesc: (e: string) => `${e} will lose access to the platform.`,
    firstVisit: "First visit", lastVisit: "Last visit", requests: "requests", publishedReviews: "Reviews posted", ipAddresses: "IP addresses", lastIp: "Last IP",
    recentActivity: "Recent activity",
    activityUnavailable: "Activity unavailable.", reviewItem: (r: number) => `Review ${r}/5`, noActivity: "No recorded activity.", activityLabel: "User activity",
    blocksUnavailable: "Blocks unavailable.", noBlocks: "No blocks", noBlocksHint: "Blocked emails and IP addresses show up here.",
    ip: "IP", email: "Email", value: "Value", reason: "Reason", since: "Since", unblockQ: "Unblock?", regainsAccess: (v: string) => `${v} will regain access.`,
  },
});
