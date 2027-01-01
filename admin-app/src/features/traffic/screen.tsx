"use client";

import { useMemo, useState } from "react";
import { Activity, ArrowLeftRight, CircleAlert, Eye, Globe2, ListTree, MapPin, Route, Users } from "lucide-react";
import { DataTable, type Column } from "@/blocks/data-table";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { RankedBars } from "@/blocks/row-list";
import { StatCard, StatGrid } from "@/blocks/stat-card";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { TimeSeries } from "@/blocks/time-series";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Analytics, RecentRequest, Traffic } from "@/core/api-types";
import { describeSpan, useFilters, withFilters } from "@/core/filters";
import { fmtDateTime, fmtNumber, fmtPct } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import "./traffic.css";

const FILTER_KEYS = ["date", "country", "page", "userType"] as const;
const statusTone = (s: number) => (s >= 500 ? "bad" : s >= 400 ? "warn" : "ok");

export default function TrafficScreen() {
  const { filters, dates } = useFilters();
  const m = useMessages(messages);
  const L = useLabels();
  const SERIES = [
    { key: "count", label: m.requests, color: "var(--chart-1)" },
    { key: "visitors", label: m.visitors, color: "var(--chart-2)" },
  ];
  const METHODS = { all: m.allMethods, GET: "GET", POST: "POST", PATCH: "PATCH", DELETE: "DELETE" };
  const STATUSES = { all: m.allStatuses, "2": m.s2, "3": m.s3, "4": m.s4, "5": m.s5 };
  const an = useApi<Analytics>(withFilters("admin/analytics", filters, dates, [...FILTER_KEYS]), { refreshMs: 30000 });
  const tr = useApi<Traffic>(withFilters("admin/traffic", filters, dates, [...FILTER_KEYS]), { refreshMs: 30000 });
  const [method, setMethod] = useState("all");
  const [status, setStatus] = useState("all");

  const recent = useMemo(() => (tr.data?.recent ?? []).filter((r) =>
    (method === "all" || r.method === method) && (status === "all" || String(r.status).startsWith(status))), [tr.data, method, status]);

  if (an.loading || tr.loading) return <LoadingBlock rows={6} />;
  if (an.error || !an.data) return <ErrorState message={an.error?.message ?? m.statsUnavailable} onRetry={an.refresh} />;
  if (tr.error || !tr.data) return <ErrorState message={tr.error?.message ?? m.trafficUnavailable} onRetry={tr.refresh} />;

  const { visitors, traffic, series, granularity, geo } = an.data;
  const failures = traffic.byStatus["4xx"] + traffic.byStatus["5xx"];
  const failureRate = traffic.totalRequests ? (failures / traffic.totalRequests) * 100 : 0;
  const span = describeSpan(filters, dates);

  const columns: Column<RecentRequest>[] = [
    { id: "ts", header: m.time, sortValue: (r) => Date.parse(r.ts), nowrap: true, muted: true, cell: (r) => fmtDateTime(r.ts) },
    { id: "path", header: m.request, grow: true, cell: (r) => <><span className="traffic-request__method">{r.method}</span> {r.path}</> },
    { id: "status", header: m.status, sortValue: (r) => r.status, cell: (r) => <StatusBadge tone={statusTone(r.status)}>{r.status}</StatusBadge> },
    { id: "who", header: m.visitor, hideBelow: "xl", muted: true, cell: (r) => r.email || (r.userType === "verified" ? m.verified : m.guest) },
    { id: "where", header: m.place, hideBelow: "2xl", muted: true, nowrap: true, cell: (r) => [r.city, r.country].filter(Boolean).join(", ") || "–" },
    { id: "ms", header: m.duration, numeric: true, sortValue: (r) => r.ms, muted: true, cell: (r) => `${r.ms} ms` },
  ];

  return (
    <Stack className="traffic-screen">
      <StatGrid label={m.indicators}>
        <StatCard icon={Users} label={m.uniqueVisitors} value={visitors.uniqueVisitors} hint={m.sinceStart(fmtNumber(visitors.allTimeUniqueVisitors))} />
        <StatCard icon={Eye} label={m.pageviews} value={visitors.pageviews} hint={m.sinceStart(fmtNumber(visitors.allTimePageviews))} />
        <StatCard icon={ArrowLeftRight} label={m.requests} value={traffic.totalRequests} hint={span} />
        <StatCard icon={CircleAlert} label={m.errorRate} value={fmtPct(failureRate)} tone={failureRate > 5 ? "bad" : undefined} hint={m.errorResponses(fmtNumber(failures))} />
      </StatGrid>

      <Panel icon={Activity} title={m.evolution} description={`${span} · ${L.granularity[granularity]}`}>
        <TimeSeries label={m.requestsAndVisitors} data={series} series={SERIES} size="lg" />
      </Panel>

      <Columns layout="three">
        <Panel icon={CircleAlert} title={m.httpStatuses}>
          <RankedBars label={m.statuses} format={fmtNumber} items={(Object.keys(traffic.byStatus) as (keyof typeof traffic.byStatus)[]).map((k) => ({ key: k, label: k, value: traffic.byStatus[k] }))} />
        </Panel>
        <Panel icon={Route} title={m.routes}>
          <RankedBars label={m.routes} format={fmtNumber} items={Object.entries(traffic.byRoute).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([r, n]) => ({ key: r, label: r, value: n }))} />
        </Panel>
        <Panel icon={Globe2} title={m.countries}>
          <RankedBars label={m.countries} format={fmtNumber} items={geo.countries.slice(0, 8).map((c) => ({ key: c.countryCode, label: c.country, value: c.visitors, hint: `${fmtNumber(c.requests)} ${m.req}` }))} />
        </Panel>
      </Columns>

      <Columns layout="main-side">
        <Panel icon={ListTree} title={m.recent} description={m.recentHint} actions={
          <div className="traffic-filters">
            <Select value={method} onValueChange={(v) => setMethod(String(v))} items={METHODS}>
              <SelectTrigger size="sm" className="traffic-filters__select" aria-label={m.method}><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(METHODS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => setStatus(String(v))} items={STATUSES}>
              <SelectTrigger size="sm" className="traffic-filters__select" aria-label={m.status}><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(STATUSES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        }>
          {recent.length ? <DataTable label={m.recent} rows={recent} columns={columns} rowKey={(r) => `${r.ts}-${r.path}-${r.ipHash}`} initialSort={{ id: "ts", dir: "desc" }} pageSize={10} /> : <EmptyState title={m.noRequest} hint={m.noRequestHint} />}
        </Panel>
        <Panel as="aside" icon={MapPin} title={m.cities}>
          <RankedBars label={m.cities} format={fmtNumber} items={geo.cities.slice(0, 10).map((c) => ({ key: `${c.countryCode}-${c.city}`, label: c.city || c.country, value: c.visitors }))} />
        </Panel>
      </Columns>
    </Stack>
  );
}
