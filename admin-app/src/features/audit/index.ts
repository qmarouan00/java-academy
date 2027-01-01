import { ScrollText } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const auditFeature: FeatureDef = {
  id: "audit",
  permission: "audit",
  title: { fr: "Journal d'audit", en: "Audit log" },
  description: { fr: "Qui a changé quoi, et quand : blocages, réglages, suppressions.", en: "Who changed what, and when: blocks, settings, deletions." },
  icon: ScrollText,
  filters: ["date"],
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/audit"],
  keywords: ["journal", "historique"],
};
