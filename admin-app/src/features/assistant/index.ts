import { Bot } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const assistantFeature: FeatureDef = {
  id: "ai",
  permission: "ai",
  title: { fr: "Assistant IA", en: "AI assistant" },
  description: { fr: "Interroge les données live de la plateforme et propose des actions à confirmer.", en: "Asks the live platform data and proposes actions to confirm." },
  icon: Bot,
  ...lazyScreen(() => import("./screen")),
  keywords: ["assistant", "question", "diagnostic", "groq", "chat"],
};
