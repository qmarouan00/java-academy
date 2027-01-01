"use client";

import { useQuery } from "./query";

/**
 * Screen-facing data hook. Backed by the shared query cache (see query.ts), so revisiting a screen
 * is instant and identical paths are fetched once. Kept as the single import screens use.
 */
export function useApi<T>(path: string | null, opts: { refreshMs?: number } = {}) {
  return useQuery<T>(path, opts);
}
