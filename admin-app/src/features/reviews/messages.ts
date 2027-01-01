import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    allCourses: "Tous les cours", allRatings: "Toutes les notes", stars: (n: number) => (n === 1 ? "1 étoile" : `${n} étoiles`), unavailable: "Avis indisponibles.",
    deleted: "Avis supprimé", abusive: "Avis abusif", blocked: (e: string) => `${e} bloqué`, csvName: "avis", csv: ["Date", "Note", "Cours", "Catégorie", "E-mail", "Message"],
    rating: "Note", message: "Message", blockedBadge: "Bloqué", course: "Cours", category: "Catégorie", author: "Auteur", date: "Date", of: "sur",
    searchPlaceholder: "Rechercher un message ou un e-mail", search: "Rechercher", byCourse: "Filtrer par cours", byRating: "Filtrer par note",
    empty: "Aucun avis", emptyHint: "Aucun avis ne correspond à ces filtres et à cette période.", reviews: "Avis", blockAuthor: "Bloquer l'auteur",
    blockTitle: "Bloquer cet auteur ?", blockDesc: (e: string) => `${e} ne pourra plus publier d'avis ni se connecter.`, block: "Bloquer", delete: "Supprimer",
    deleteTitle: "Supprimer cet avis ?", deleteDesc: "Cette action est définitive.", page: "Page", ipHash: "Empreinte IP", signals: "Signaux",
    emailBlocked: "E-mail bloqué", ipBlocked: "IP bloquée", none: "Aucun", verified: "vérifié", guest: "invité",
  },
  en: {
    allCourses: "All courses", allRatings: "All ratings", stars: (n: number) => (n === 1 ? "1 star" : `${n} stars`), unavailable: "Reviews unavailable.",
    deleted: "Review deleted", abusive: "Abusive review", blocked: (e: string) => `${e} blocked`, csvName: "reviews", csv: ["Date", "Rating", "Course", "Category", "Email", "Message"],
    rating: "Rating", message: "Message", blockedBadge: "Blocked", course: "Course", category: "Category", author: "Author", date: "Date", of: "of",
    searchPlaceholder: "Search a message or an email", search: "Search", byCourse: "Filter by course", byRating: "Filter by rating",
    empty: "No reviews", emptyHint: "No review matches these filters and this period.", reviews: "Reviews", blockAuthor: "Block the author",
    blockTitle: "Block this author?", blockDesc: (e: string) => `${e} will no longer be able to post reviews or sign in.`, block: "Block", delete: "Delete",
    deleteTitle: "Delete this review?", deleteDesc: "This cannot be undone.", page: "Page", ipHash: "IP fingerprint", signals: "Signals",
    emailBlocked: "Email blocked", ipBlocked: "IP blocked", none: "None", verified: "verified", guest: "guest",
  },
});
