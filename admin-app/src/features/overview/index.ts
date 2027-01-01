import { LayoutDashboard } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

/** The ONLY file other parts of the app may import from this feature. */
export const overviewFeature: FeatureDef = {
  id: "overview",
  permission: "overview",
  title: { fr: "Vue d'ensemble", en: "Overview" },
  description: { fr: "L'état de la plateforme en un coup d'œil : trafic, avis, alertes et santé des services.", en: "The platform at a glance: traffic, reviews, alerts and service health." },
  icon: LayoutDashboard,
  filters: ["date", "country", "page", "userType"],
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/overview", "admin/reviews", "admin/alerts"],
  keywords: ["accueil", "dashboard"],
};
