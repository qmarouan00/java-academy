"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getLocale, type Locale } from "./i18n";

/**
 * Global filters (ADR 0002). The URL is the source of truth: ?range=30d&country=MA&page=java&userType=verified
 * Features declare which controls they honour in FeatureDef.filters; screens build API paths with withFilters().
 */
export type FilterKey = "date" | "country" | "page" | "userType";

export const RANGE_IDS = ["today", "7d", "30d", "90d", "12m", "all", "custom"] as const;
export type RangeId = (typeof RANGE_IDS)[number];
const RANGE_TEXT: Record<Locale, Record<RangeId, string>> = {
  fr: { today: "Aujourd'hui", "7d": "7 derniers jours", "30d": "30 derniers jours", "90d": "90 derniers jours", "12m": "12 derniers mois", all: "Depuis le début", custom: "Personnalisé" },
  en: { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days", "12m": "Last 12 months", all: "All time", custom: "Custom" },
};
/** Range labels in the active locale. */
export const rangeLabels = (): Record<RangeId, string> => RANGE_TEXT[getLocale()];

export type Filters = { range: RangeId; from: string; to: string; country: string; page: string; userType: string };
export type DateSpan = { from: string; to: string } | null; // null = no date limit ("all")

export const DEFAULT_FILTERS: Filters = { range: "7d", from: "", to: "", country: "all", page: "all", userType: "all" };
const KEYS = Object.keys(DEFAULT_FILTERS) as (keyof Filters)[];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function parseFilters(sp: URLSearchParams): Filters {
  const range = sp.get("range");
  return {
    range: range && (RANGE_IDS as readonly string[]).includes(range) ? (range as RangeId) : DEFAULT_FILTERS.range,
    from: DAY.test(sp.get("from") ?? "") ? sp.get("from")! : "",
    to: DAY.test(sp.get("to") ?? "") ? sp.get("to")! : "",
    country: sp.get("country") || "all",
    page: sp.get("page") || "all",
    userType: sp.get("userType") || "all",
  };
}

/** Search string with only the non-default filters (what the URL and sidebar links carry). */
export function filtersToSearch(f: Filters): string {
  const p = new URLSearchParams();
  for (const k of KEYS) {
    if (k === "from" || k === "to") continue;
    if (f[k] !== DEFAULT_FILTERS[k]) p.set(k, f[k]);
  }
  if (f.range === "custom") { if (f.from) p.set("from", f.from); if (f.to) p.set("to", f.to); }
  return p.toString();
}

const shift = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Turn a preset into concrete UTC days (the API buckets by UTC day). */
export function resolveDates(f: Filters, today: string): DateSpan {
  switch (f.range) {
    case "today": return { from: today, to: today };
    case "7d": return { from: shift(today, -6), to: today };
    case "30d": return { from: shift(today, -29), to: today };
    case "90d": return { from: shift(today, -89), to: today };
    case "12m": return { from: shift(today, -364), to: today };
    case "all": return null;
    case "custom": {
      const from = f.from || f.to || today;
      const to = f.to || f.from || today;
      return from <= to ? { from, to } : { from: to, to: from };
    }
  }
}

/* The client's current UTC day. Unknown during prerender (null), so nothing fetches with a frozen date. */
const todayUtc = () => new Date().toISOString().slice(0, 10);
const noop = () => () => {};
export function useToday(): string | null {
  return useSyncExternalStore(noop, todayUtc, () => null);
}

/** Read + write the global filters. */
export function useFilters() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(new URLSearchParams(sp.toString())), [sp]);
  const today = useToday();
  const dates = today ? resolveDates(filters, today) : undefined; // undefined = not known yet

  const set = useCallback((patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    const others = new URLSearchParams(window.location.search);
    for (const k of KEYS) others.delete(k);
    const merged = new URLSearchParams([...others, ...new URLSearchParams(filtersToSearch(next))]);
    const qs = merged.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [filters, pathname, router]);

  const reset = useCallback(() => set({ ...DEFAULT_FILTERS }), [set]);
  const isDefault = filtersToSearch(filters) === "";
  return { filters, dates, today, set, reset, isDefault };
}

/**
 * API path with the filters this endpoint understands. Returns null until the client knows "today",
 * so screens simply wait (useApi(null) does not fetch).
 */
export function withFilters(path: string, f: Filters, dates: DateSpan | undefined, keys: FilterKey[]): string | null {
  if (dates === undefined) return null;
  const p = new URLSearchParams();
  if (keys.includes("date") && dates) { p.set("from", dates.from); p.set("to", dates.to); }
  if (keys.includes("country") && f.country !== "all") p.set("country", f.country);
  if (keys.includes("page") && f.page !== "all") p.set("page", f.page);
  if (keys.includes("userType") && f.userType !== "all") p.set("userType", f.userType);
  const qs = p.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Client-side date filter for lists the API does not filter (reviews, users, audit). */
export function inDateSpan(iso: string | null | undefined, dates: DateSpan | undefined): boolean {
  if (!dates) return true;
  if (!iso) return false;
  const day = iso.slice(0, 10);
  return day >= dates.from && day <= dates.to;
}

/** Human label for the active span in the active locale, e.g. "Last 7 days" or "01/12/2026 → 31/12/2026". */
export function describeSpan(f: Filters, dates: DateSpan | undefined): string {
  if (f.range !== "custom" || !dates) return rangeLabels()[f.range];
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(getLocale() === "fr" ? "fr-FR" : "en-GB", { timeZone: "UTC" });
  return dates.from === dates.to ? fmt(dates.from) : `${fmt(dates.from)} → ${fmt(dates.to)}`;
}

/* ---- tiny store so the sidebar can carry the filters in its links without useSearchParams ---- */
let currentSearch = "";
const listeners = new Set<() => void>();
export function publishFilterSearch(search: string) {
  if (search === currentSearch) return;
  currentSearch = search;
  listeners.forEach((l) => l());
}
export function useFilterSearch(): string {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => void listeners.delete(cb); },
    () => currentSearch,
    () => "",
  );
}
