import { BellRing } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const alertsFeature: FeatureDef = {
  id: "alerts",
  permission: "manage_alerts",
  title: { fr: "Alertes", en: "Alerts" },
  description: { fr: "Alertes actives, seuils de déclenchement et notification par webhook.", en: "Active alerts, trigger thresholds and webhook notification." },
  icon: BellRing,
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/alerts"],
  keywords: ["webhook", "seuils", "notification"],
};
