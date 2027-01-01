"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { features } from "@/features/registry";

/** "/" opens the first feature in the registry, so removing a feature never breaks the entry point. */
export function HomeRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/${features[0].id}`);
  }, [router]);
  return null;
}
