import { ShieldAlert } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const securityFeature: FeatureDef = {
  id: "security",
  permission: "monitoring",
  title: { fr: "Sécurité", en: "Security" },
  description: { fr: "IP suspectes, trafic par adresse IP avec étiquettes, et journal des connexions.", en: "Suspicious IPs, traffic per IP address with labels, and the sign-in log." },
  icon: ShieldAlert,
  filters: ["date"],
  ...lazyScreen(() => import("./screen")),
  keywords: ["ip", "suspect", "otp", "connexion", "étiquette", "bloquer ip"],
};
