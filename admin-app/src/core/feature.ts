import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import type { FilterKey } from "./filters";
import type { Localized } from "./i18n";
import type { LucideIcon } from "lucide-react";

/**
 * THE CONTRACT every console feature implements (see docs/ARCHITECTURE.md).
 * A feature is a folder src/features/<id>/ whose index.ts exports one FeatureDef.
 * The shell (sidebar, routing, role checks) reads the registry and knows nothing else.
 */
export type Role = "admin" | "moderator";

export type FeatureDef = {
  /** URL segment and unique id: /overview, /reviews ... */
  id: string;
  /** Sidebar label and page title, in each language. */
  title: Localized;
  /** One line describing the screen (command palette, docs), in each language. */
  description: Localized;
  icon: LucideIcon;
  /** Restrict the sidebar entry to roles granted this permission (see /api/admin/auth/me). Omit = visible to everyone signed in. The API always enforces access. */
  permission?: string;
  /** The screen, lazy-loaded so the registry stays light: lazy(() => import("./screen")). */
  Screen: LazyExoticComponent<ComponentType> | ComponentType;
  /** Start loading the screen code ahead of time (sidebar hover). Use lazyScreen() to get it. */
  preload?: () => void;
  /** API paths to warm in the cache right after login, so the screen opens instantly. */
  prefetch?: string[];
  /** Global filter controls this screen honours (the top-bar filter shows only these). Omit = no filter bar. */
  filters?: FilterKey[];
  /** Extra words the command palette matches on. */
  keywords?: string[];
};

/** `...lazyScreen(() => import("./screen"))` gives both `Screen` and `preload`. */
export function lazyScreen(load: () => Promise<{ default: ComponentType }>) {
  return { Screen: lazy(load), preload: () => void load() };
}
