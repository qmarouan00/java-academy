import { Box } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

/** The ONLY file other parts of the app may import from this feature. */
export const __camel__Feature: FeatureDef = {
  id: "__id__",
  title: { fr: "__Title__", en: "__Title__" },
  description: { fr: "Décrivez ici ce que l'écran permet de faire.", en: "Describe what this screen lets you do." },
  icon: Box,
  // filters: ["date"],            // honour the global period filter (see docs/ARCHITECTURE.md)
  // permission: "monitoring",     // hide from roles without this permission
  ...lazyScreen(() => import("./screen")),
  // prefetch: ["admin/…"],        // warm this data right after login
};
