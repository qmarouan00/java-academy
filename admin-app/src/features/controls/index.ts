import { SlidersHorizontal } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const controlsFeature: FeatureDef = {
  id: "controls",
  permission: "controls",
  title: { fr: "Contrôles", en: "Controls" },
  description: { fr: "Alimentation, services, options côté client, limites de débit et bannière d'annonce.", en: "Power, services, client options, rate limits, announcement banner, appearance and catalogue." },
  icon: SlidersHorizontal,
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/config", "admin/server-report"],
  keywords: ["services", "flags", "bannière", "limites"],
};
