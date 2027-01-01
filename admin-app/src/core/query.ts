"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api, ApiError } from "./api";

/**
 * Shared query cache (stale-while-revalidate), dependency-free.
 * - One entry per API path: screens that read the same path share one request.
 * - Navigating back shows cached data instantly and revalidates in the background.
 * - Polling runs only while a screen is subscribed and the tab is visible.
 */
export type Entry<T = unknown> = {
  data: T | undefined;
  error: ApiError | undefined;
  /** Timestamp (ms) of the last successful fetch. */
  updatedAt: number;
  /** A request is in flight. */
  fetching: boolean;
};

const EMPTY: Entry = { data: undefined, error: undefined, updatedAt: 0, fetching: false };
const store = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
const inflight = new Map<string, Promise<void>>();
const globalListeners = new Set<() => void>();

function emit(key: string) {
  listeners.get(key)?.forEach((l) => l());
  globalListeners.forEach((l) => l());
}

function patch(key: string, next: Partial<Entry>) {
  store.set(key, { ...(store.get(key) ?? EMPTY), ...next });
  emit(key);
}

/** Fetch (deduplicated). Keeps previous data visible on error. */
export function fetchQuery(key: string): Promise<void> {
  const running = inflight.get(key);
  if (running) return running;
  patch(key, { fetching: true });
  const p = api
    .get<unknown>(key)
    .then((data) => patch(key, { data, error: undefined, updatedAt: Date.now(), fetching: false }))
    .catch((e: unknown) => patch(key, { error: e instanceof ApiError ? e : new ApiError(String(e), 0), fetching: false }))
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Warm the cache without subscribing (used after login and on sidebar hover). */
export function prefetchQuery(key: string, maxAgeMs = 20_000) {
  const e = store.get(key);
  if (e && Date.now() - e.updatedAt < maxAgeMs) return;
  void fetchQuery(key);
}

/** Revalidate every cached path that starts with `prefix` (after a mutation). */
export function invalidateQueries(prefix = "") {
  for (const key of store.keys()) if (key.startsWith(prefix)) void fetchQuery(key);
}

/** Read a cached value without subscribing (command palette search, etc.). */
export function peekQuery<T>(key: string): T | undefined {
  return store.get(key)?.data as T | undefined;
}

/** Subscribe to "anything is fetching / anything updated" for the top bar status. */
export function useQueryStatus() {
  const subscribe = useCallback((cb: () => void) => {
    globalListeners.add(cb);
    return () => void globalListeners.delete(cb);
  }, []);
  const fetching = useSyncExternalStore(subscribe, () => [...store.values()].some((e) => e.fetching), () => false);
  const updatedAt = useSyncExternalStore(subscribe, () => Math.max(0, ...[...store.values()].map((e) => e.updatedAt)), () => 0);
  return { fetching, updatedAt };
}

const subscriberCount = new Map<string, number>();

export function useQuery<T>(key: string | null, opts: { refreshMs?: number; staleMs?: number } = {}) {
  const { refreshMs, staleMs = 5_000 } = opts;

  const subscribe = useCallback(
    (cb: () => void) => {
      if (!key) return () => {};
      let set = listeners.get(key);
      if (!set) listeners.set(key, (set = new Set()));
      set.add(cb);
      return () => void set.delete(cb);
    },
    [key],
  );
  const entry = useSyncExternalStore(subscribe, () => (key ? store.get(key) ?? EMPTY : EMPTY), () => EMPTY) as Entry<T>;

  useEffect(() => {
    if (!key) return;
    subscriberCount.set(key, (subscriberCount.get(key) ?? 0) + 1);
    const cached = store.get(key);
    if (!cached || Date.now() - cached.updatedAt > staleMs) void fetchQuery(key);
    let timer: ReturnType<typeof setInterval> | undefined;
    if (refreshMs) timer = setInterval(() => { if (!document.hidden) void fetchQuery(key); }, refreshMs);
    const onVisible = () => {
      const e = store.get(key);
      if (!document.hidden && (!e || Date.now() - e.updatedAt > (refreshMs ?? staleMs))) void fetchQuery(key);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      subscriberCount.set(key, (subscriberCount.get(key) ?? 1) - 1);
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key, refreshMs, staleMs]);

  const refresh = useCallback(() => (key ? fetchQuery(key) : Promise.resolve()), [key]);
  return {
    data: entry.data,
    error: entry.error,
    loading: !!key && entry.data === undefined && !entry.error,
    refreshing: entry.fetching && entry.data !== undefined,
    updatedAt: entry.updatedAt,
    refresh,
  };
}
