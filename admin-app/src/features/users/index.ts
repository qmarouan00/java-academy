import { Users } from "lucide-react";
import { lazyScreen, type FeatureDef } from "@/core/feature";

export const usersFeature: FeatureDef = {
  id: "users",
  permission: "users",
  title: { fr: "Utilisateurs", en: "Users" },
  description: { fr: "Comptes vérifiés et invités, leur activité, les blocages et la modération.", en: "Verified and guest accounts, their activity, blocks and moderation." },
  icon: Users,
  filters: ["date"],
  ...lazyScreen(() => import("./screen")),
  prefetch: ["admin/users"],
  keywords: ["comptes", "ip", "bloqués", "timeline", "activité"],
};
