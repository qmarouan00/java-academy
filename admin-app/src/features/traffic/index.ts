import { Activity } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const trafficFeature: FeatureDef = {
  id: "traffic",
  permission: "monitoring",
  title: { fr: "Trafic", en: "Traffic" },
  description: { fr: "Requêtes, visiteurs, statuts, routes et géographie sur la période choisie.", en: "Requests, visitors, statuses, routes and geography for the chosen period." },
  icon: Activity,
  filters: ["date", "country", "page", "userType"],
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/analytics", "admin/traffic"],
  keywords: ["supervision", "visiteurs", "requêtes", "pays", "villes", "routes"],
};
