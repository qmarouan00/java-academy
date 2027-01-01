import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    subtitle: "Accès sécurisé par rôle", target: "Serveur cible", username: "Identifiant", password: "Mot de passe",
    signingIn: "Connexion…", signIn: "Se connecter", unreachable: "Impossible de joindre la console.", offline: "Console injoignable.", refused: "Connexion refusée.",
    language: "Langue",
  },
  en: {
    subtitle: "Role-based secure access", target: "Target server", username: "Username", password: "Password",
    signingIn: "Signing in…", signIn: "Sign in", unreachable: "Cannot reach the console.", offline: "Console unreachable.", refused: "Sign-in refused.",
    language: "Language",
  },
});
