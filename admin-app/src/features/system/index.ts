import { HardDrive } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const systemFeature: FeatureDef = {
  id: "system",
  permission: "maintenance",
  title: { fr: "Système", en: "System" },
  description: { fr: "Sauvegarde complète, maintenance de la base et redémarrage du serveur.", en: "Full backup, database maintenance and server restart." },
  icon: HardDrive,
  ...lazyScreen(() => import("./screen")),
  keywords: ["sauvegarde", "backup", "redémarrer", "wal", "cache", "maintenance"],
};
