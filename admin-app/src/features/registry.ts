import type { FeatureDef } from "@/core/feature";
// @features:imports
import { overviewFeature } from "./overview";
import { liveFeature } from "./live";
import { trafficFeature } from "./traffic";
import { usageFeature } from "./usage";
import { usersFeature } from "./users";
import { reviewsFeature } from "./reviews";
import { healthFeature } from "./health";
import { securityFeature } from "./security";
import { alertsFeature } from "./alerts";
import { controlsFeature } from "./controls";
import { assistantFeature } from "./assistant";
import { systemFeature } from "./system";
import { auditFeature } from "./audit";

/**
 * THE FEATURE REGISTRY (ADR 0001).
 * Add a feature: `npm run new:feature -- <id> "<Title>"` (creates the folder and adds its line here; order = sidebar order).
 * Remove a feature: delete its folder and its line. Nothing else may reference it.
 */
export const features: FeatureDef[] = [
  // @features:list
  overviewFeature,
  liveFeature,
  trafficFeature,
  usageFeature,
  usersFeature,
  reviewsFeature,
  healthFeature,
  securityFeature,
  alertsFeature,
  controlsFeature,
  assistantFeature,
  systemFeature,
  auditFeature,
];

export const getFeature = (id: string) => features.find((f) => f.id === id);
