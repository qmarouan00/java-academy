import { defineMessages } from "./i18n";

/** Words shared by blocks and the shell (buttons, states, pagination…). */
export const common = defineMessages({
  fr: {
    retry: "Réessayer", cancel: "Annuler", confirm: "Confirmer", save: "Enregistrer", loading: "Chargement",
    refresh: "Actualiser", exportCsv: "CSV", search: "Rechercher", none: "Aucun", yes: "oui", no: "non",
    rowsPerPage: "Lignes par page", perPage: "/ page", previousPage: "Page précédente", nextPage: "Page suivante", pagination: "Pagination",
    noResult: "0 résultat", rangeOf: (a: string, b: string, total: string) => `${a}–${b} sur ${total}`, of: "sur",
    screenCrashed: (name: string, msg: string) => `L'écran « ${name} » n'a pas pu s'afficher (${msg}). Le serveur renvoie peut-être un format plus ancien.`,
    unavailable: "Données indisponibles.", verified: "vérifié", guest: "invité", online: "en ligne", offline: "hors ligne",
  },
  en: {
    retry: "Retry", cancel: "Cancel", confirm: "Confirm", save: "Save", loading: "Loading",
    refresh: "Refresh", exportCsv: "CSV", search: "Search", none: "None", yes: "yes", no: "no",
    rowsPerPage: "Rows per page", perPage: "/ page", previousPage: "Previous page", nextPage: "Next page", pagination: "Pagination",
    noResult: "0 results", rangeOf: (a: string, b: string, total: string) => `${a}–${b} of ${total}`, of: "of",
    screenCrashed: (name: string, msg: string) => `The "${name}" screen could not be displayed (${msg}). The server may be returning an older format.`,
    unavailable: "Data unavailable.", verified: "verified", guest: "guest", online: "online", offline: "offline",
  },
});
