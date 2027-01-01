import { defineMessages } from "@/core/i18n";

export const shellMessages = defineMessages({
  fr: {
    console: "Console", menuToggle: "Afficher ou masquer le menu", online: (n: number) => `${n} en ligne`, onlineTitle: "Visiteurs en ligne maintenant",
    refreshing: "Actualisation…", updated: (rel: string) => `Mis à jour ${rel}`, refreshAll: "Tout actualiser", search: "Rechercher",
    filters: "Filtres globaux", period: "Période", from: "Du", to: "Au", country: "Pays", page: "Page", visitorType: "Type de visiteur",
    allCountries: "Tous les pays", allPages: "Toutes les pages", allVisitors: "Tous les visiteurs", verifiedOtp: "Vérifiés (OTP)", guests: "Invités", reset: "Réinitialiser",
    signedInAs: (u: string) => `Connecté en tant que ${u}`, signOut: "Se déconnecter", signedOut: "Déconnecté", language: "Langue",
    admin: "Administrateur", moderator: "Modérateur", theme: "Basculer entre le thème clair et le thème sombre",
    paletteTitle: "Recherche", paletteDescription: "Aller à un écran, lancer une action ou trouver un utilisateur ou un avis.",
    palettePlaceholder: "Aller à, action, e-mail, avis…", noResults: "Aucun résultat.", goTo: "Aller à", actions: "Actions",
    users: "Utilisateurs", reviews: "Avis", toggleTheme: "Basculer le thème", switchLanguage: "Switch to English",
  },
  en: {
    console: "Console", menuToggle: "Show or hide the menu", online: (n: number) => `${n} online`, onlineTitle: "Visitors online now",
    refreshing: "Refreshing…", updated: (rel: string) => `Updated ${rel}`, refreshAll: "Refresh everything", search: "Search",
    filters: "Global filters", period: "Period", from: "From", to: "To", country: "Country", page: "Page", visitorType: "Visitor type",
    allCountries: "All countries", allPages: "All pages", allVisitors: "All visitors", verifiedOtp: "Verified (OTP)", guests: "Guests", reset: "Reset",
    signedInAs: (u: string) => `Signed in as ${u}`, signOut: "Sign out", signedOut: "Signed out", language: "Language",
    admin: "Administrator", moderator: "Moderator", theme: "Switch between light and dark theme",
    paletteTitle: "Search", paletteDescription: "Go to a screen, run an action or find a user or a review.",
    palettePlaceholder: "Go to, action, email, review…", noResults: "No results.", goTo: "Go to", actions: "Actions",
    users: "Users", reviews: "Reviews", toggleTheme: "Toggle theme", switchLanguage: "Passer en français",
  },
});
