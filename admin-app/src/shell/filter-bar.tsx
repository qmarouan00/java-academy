"use client";

import { useEffect } from "react";
import { CalendarRange, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { describeSpan, filtersToSearch, publishFilterSearch, rangeLabels, useFilters, type FilterKey, type RangeId } from "@/core/filters";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { shellMessages } from "./messages";
import { useApi } from "@/core/use-api";

type Facets = { facets?: { countries?: { countryCode: string; country: string }[] } };

/** Keeps the sidebar links in sync with the URL filters, on every screen (even without a filter bar). */
export function FilterSync() {
  const { filters } = useFilters();
  useEffect(() => publishFilterSearch(filtersToSearch(filters)), [filters]);
  return null;
}

/** The global filter bar: period + the segments the current screen declares. */
export function FilterBar({ keys }: { keys: FilterKey[] }) {
  const { filters, dates, set, reset, isDefault } = useFilters();
  const m = useMessages(shellMessages);
  const L = useLabels();
  const RANGES = rangeLabels();
  const USER_TYPES = { all: m.allVisitors, verified: m.verifiedOtp, guest: m.guests };
  const PAGES = { all: m.allPages, ...L.pages };
  const facets = useApi<Facets>(keys.includes("country") ? "admin/analytics" : null);
  const countries: Record<string, string> = Object.fromEntries([["all", m.allCountries], ...(facets.data?.facets?.countries ?? []).map((c) => [c.countryCode, c.country])]);

  return (
    <search className="filter-bar" aria-label={m.filters}>
      <CalendarRange className="filter-bar__icon" aria-hidden />
      {keys.includes("date") ? (
        <>
          <Select value={filters.range} onValueChange={(v) => set({ range: v as RangeId })} items={RANGES}>
            <SelectTrigger size="sm" className="filter-bar__range" aria-label={m.period}><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(RANGES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
          {filters.range === "custom" ? (
            <>
              <Input type="date" className="filter-bar__date" aria-label={m.from} value={dates?.from ?? ""} max={dates?.to} onChange={(e) => set({ from: e.target.value })} />
              <Input type="date" className="filter-bar__date" aria-label={m.to} value={dates?.to ?? ""} min={dates?.from} onChange={(e) => set({ to: e.target.value })} />
            </>
          ) : null}
        </>
      ) : null}
      {keys.includes("country") ? (
        <Select value={filters.country} onValueChange={(v) => set({ country: String(v) })} items={countries}>
          <SelectTrigger size="sm" className="filter-bar__segment" aria-label={m.country}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(countries).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      ) : null}
      {keys.includes("page") ? (
        <Select value={filters.page} onValueChange={(v) => set({ page: String(v) })} items={PAGES}>
          <SelectTrigger size="sm" className="filter-bar__segment" aria-label={m.page}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(PAGES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      ) : null}
      {keys.includes("userType") ? (
        <Select value={filters.userType} onValueChange={(v) => set({ userType: String(v) })} items={USER_TYPES}>
          <SelectTrigger size="sm" className="filter-bar__segment" aria-label={m.visitorType}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(USER_TYPES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      ) : null}
      {!isDefault ? <Button variant="ghost" size="sm" onClick={reset}><RotateCcw data-icon="inline-start" /> {m.reset}</Button> : null}
      <span className="filter-bar__span" aria-live="polite">{describeSpan(filters, dates)}</span>
    </search>
  );
}
