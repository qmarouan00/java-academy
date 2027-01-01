import { ChartColumn } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const usageFeature: FeatureDef = {
  id: "usage",
  permission: "features",
  title: { fr: "Utilisation", en: "Usage" },
  description: { fr: "Adoption des fonctionnalités, sujets consultés, recherches sans résultat et consommation IA.", en: "Feature adoption, course topics, searches without results and AI consumption." },
  icon: ChartColumn,
  filters: ["date", "page"],
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/features", "admin/ai-usage"],
  keywords: ["statistiques", "télémétrie", "ia", "tokens", "recherches"],
};
