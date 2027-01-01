import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    allSources: "Toutes sources", console: "Console", ai: "Assistant IA", unavailable: "Journal indisponible.", date: "Date", action: "Action",
    target: "Cible", change: "Avant → après", source: "Source", author: "Auteur", entries: (n: string) => `${n} entrées`,
    searchPlaceholder: "Action, cible ou auteur", empty: "Aucune action", emptyHint: "Les actions d'administration de la période apparaîtront ici.", log: "Journal d'audit",
    csv: ["Date", "Action", "Cible", "Avant", "Après", "Source", "Auteur"],
  },
  en: {
    allSources: "All sources", console: "Console", ai: "AI assistant", unavailable: "Log unavailable.", date: "Date", action: "Action",
    target: "Target", change: "Before → after", source: "Source", author: "Author", entries: (n: string) => `${n} entries`,
    searchPlaceholder: "Action, target or author", empty: "No actions", emptyHint: "Admin actions for the period will show up here.", log: "Audit log",
    csv: ["Date", "Action", "Target", "Before", "After", "Source", "Author"],
  },
});
