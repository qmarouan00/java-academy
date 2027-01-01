import { Radio } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const liveFeature: FeatureDef = {
  id: "live",
  permission: "overview",
  title: { fr: "En direct", en: "Live" },
  description: { fr: "Qui est en ligne maintenant, sur quelle page et depuis où.", en: "Who is online right now, on which page and from where." },
  icon: Radio,
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/overview"],
  keywords: ["en ligne", "présence", "temps réel", "online"],
};
