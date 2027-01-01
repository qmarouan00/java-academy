import { defineMessages } from "@/core/i18n";

/** Every string this feature shows, in both languages. `en` must have exactly the same keys (type-checked). */
export const messages = defineMessages({
  fr: { unavailable: "Données indisponibles.", emptyTitle: "Écran créé depuis le modèle", emptyHint: "Composez-le avec les blocs de docs/BLOCKS.md." },
  en: { unavailable: "Data unavailable.", emptyTitle: "Screen created from the template", emptyHint: "Build it with the blocks in docs/BLOCKS.md." },
});
