import { MessageSquareText } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const reviewsFeature: FeatureDef = {
  id: "reviews",
  permission: "reviews",
  title: { fr: "Avis", en: "Reviews" },
  description: { fr: "Les retours des étudiants : filtrer, modérer, supprimer ou bloquer un auteur.", en: "Student feedback: filter, moderate, delete or block an author." },
  icon: MessageSquareText,
  filters: ["date"],
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/reviews"],
  keywords: ["notes", "modération", "avis"],
};
