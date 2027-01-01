"use client";

import { useEffect } from "react";
import { prefetchQuery } from "@/core/query";
import { canSee, useSession } from "@/core/use-session";
import { features } from "@/features/registry";

/** After the shell mounts, warm each visible screen's data and code so navigation feels instant. */
export function Warmup() {
  const session = useSession();
  useEffect(() => {
    if (!session?.authenticated) return;
    const run = () => {
      for (const f of features) {
        if (!canSee(f.permission, session)) continue;
        f.preload?.();
        f.prefetch?.forEach((p) => prefetchQuery(p));
      }
    };
    const id = window.setTimeout(run, 150);
    return () => window.clearTimeout(id);
  }, [session]);
  return null;
}
